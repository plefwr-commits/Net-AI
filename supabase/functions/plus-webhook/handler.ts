// Net AI Plus (Stage 50): RevenueCat calls this on every purchase, renewal,
// claimed price drop, cancellation and end. It keeps plus_subscriptions up to
// date: whether Plus is on, the step billed, and the months paid, which is
// what earns each price drop and lifts the day's AI limit.
//
// It isn't called by the app, so it's deployed without Supabase's sign-in
// check. Instead RevenueCat sends the Authorization value set in its
// dashboard, which must match the REVENUECAT_WEBHOOK_SECRET Supabase secret.
// Every event is handled once: a retry of one already saved changes nothing.
// Two events for one person at once can't overwrite each other: each save
// checks the row's version, and one that misses reads the row again.

import { applyPlusEvent, cleanPlusEvent, isPaidMonth, type PlusEvent, type PlusRecord, transferPlus } from '../_shared/core/plus.ts';
import { json, readJson } from '../_shared/http.ts';

export type PlusServerEvent = 'plus_paid' | 'plus_cancelled' | 'plus_expired';

export interface PlusWebhookDeps {
  /** REVENUECAT_WEBHOOK_SECRET; nothing is accepted without it. */
  secret: string | undefined;
  /** Test Store purchases cost nothing, so they only count when PLUS_ACCEPT_TEST_STORE is "true". */
  acceptTestStore: boolean;
  /** Records an event id; false if it was already handled. */
  claimEvent(id: string, type: string): Promise<boolean>;
  /** Lets an event be handled again after it couldn't be saved. */
  forgetEvent(id: string): Promise<void>;
  /** Someone's record and its version (null when they have no row yet). */
  load(userId: string): Promise<{ record: PlusRecord | null; version: number | null }>;
  /**
   * Saves a record if the row is still at `version` (null: there's no row
   * yet). 'conflict' when another save got there first; 'no_user' when the
   * account no longer exists.
   */
  save(userId: string, record: PlusRecord, version: number | null): Promise<'saved' | 'no_user' | 'conflict'>;
  track(userId: string, event: PlusServerEvent, props: Record<string, unknown>): Promise<void>;
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The dashboard's Authorization value, sent as is or as a bearer token. */
export function webhookAuthorized(header: string | null, secret: string): boolean {
  if (!header || secret.length === 0) return false;
  const given = header.trim();
  return sameText(given, secret) || sameText(given, `Bearer ${secret}`);
}

async function quietly(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error('[plus-webhook] track failed', (error as Error)?.message);
  }
}

async function tracked(deps: PlusWebhookDeps, userId: string, event: PlusEvent, after: PlusRecord): Promise<void> {
  if (isPaidMonth(event)) await quietly(() => deps.track(userId, 'plus_paid', { month: after.monthsPaid, step: after.step }));
  else if (event.type === 'CANCELLATION') await quietly(() => deps.track(userId, 'plus_cancelled', { months: after.monthsPaid }));
  else if (event.type === 'EXPIRATION') await quietly(() => deps.track(userId, 'plus_expired', { months: after.monthsPaid }));
}

/** Saves tries before giving up (RevenueCat then retries the whole event later). */
export const PLUS_SAVE_TRIES = 3;

class Busy extends Error {}

/**
 * Reads someone's record, changes it and saves it, reading again when another
 * save got there first. Returns the saved record, or null when there's no account.
 */
async function update(deps: PlusWebhookDeps, userId: string, change: (record: PlusRecord | null) => PlusRecord): Promise<PlusRecord | null> {
  for (let i = 0; i < PLUS_SAVE_TRIES; i += 1) {
    const { record, version } = await deps.load(userId);
    const next = change(record);
    const saved = await deps.save(userId, next, version);
    if (saved === 'saved') return next;
    if (saved === 'no_user') return null;
  }
  throw new Busy('busy');
}

async function notSaved(deps: PlusWebhookDeps, event: PlusEvent, error: unknown): Promise<Response> {
  // Forget the event so RevenueCat's retry is handled.
  await deps.forgetEvent(event.id).catch(() => {});
  console.error('[plus-webhook] not saved', (error as Error)?.message);
  return json({ error: error instanceof Busy ? 'busy' : 'not_saved' }, 500);
}

async function handleTransfer(event: PlusEvent, deps: PlusWebhookDeps): Promise<Response> {
  const from = event.transferredFrom[0];
  const to = event.transferredTo[0];
  if (!from || !to || from === to) return json({ status: 'ignored', reason: 'no_user' });
  if (!(await deps.claimEvent(event.id, event.type))) return json({ status: 'duplicate' });
  try {
    const { record: before } = await deps.load(from);
    if ((await update(deps, to, (target) => transferPlus(before, target).to)) === null) return json({ status: 'ignored', reason: 'no_user' });
    if (before) await update(deps, from, (source) => transferPlus(source, null).from);
    return json({ status: 'ok' });
  } catch (error) {
    return notSaved(deps, event, error);
  }
}

export async function handlePlusWebhook(req: Request, deps: PlusWebhookDeps): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!deps.secret) return json({ error: 'not_configured' }, 503);
  if (!webhookAuthorized(req.headers.get('authorization'), deps.secret)) return json({ error: 'unauthorized' }, 401);

  const event = cleanPlusEvent(await readJson(req));
  if (!event) return json({ error: 'bad_request' }, 400);
  if (event.type === 'TEST') return json({ status: 'ok', test: true });
  if (event.store === 'TEST_STORE' && !deps.acceptTestStore) return json({ status: 'ignored', reason: 'test_store' });
  if (event.type === 'OTHER') return json({ status: 'ignored', reason: 'type' });
  if (event.type === 'TRANSFER') return handleTransfer(event, deps);

  const userId = event.userIds[0];
  if (!userId) return json({ status: 'ignored', reason: 'no_user' });
  if (!(await deps.claimEvent(event.id, event.type))) return json({ status: 'duplicate' });

  let after: PlusRecord | null;
  try {
    after = await update(deps, userId, (record) => applyPlusEvent(record, event));
  } catch (error) {
    return notSaved(deps, event, error);
  }
  if (after === null) return json({ status: 'ignored', reason: 'no_user' });
  await tracked(deps, userId, event, after);
  return json({ status: 'ok' });
}
