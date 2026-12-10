// Stage 50: the plus-webhook Edge Function. Only RevenueCat (with the shared
// secret) gets in; each event is handled once; trials, renewals, claimed
// drops, cancels and transfers land in the right record; a save that loses a
// race reads again; a failed save lets RevenueCat's retry through; and Test
// Store purchases only count when asked to.

import { claimableStep, NO_PLUS, type PlusRecord, plusProductId } from '@core/plus.ts';
import { handlePlusWebhook, PLUS_SAVE_TRIES, type PlusWebhookDeps, webhookAuthorized } from '../../supabase/functions/plus-webhook/handler.ts';

const SECRET = 'rc-hook-secret-123';
const ME = '0b6f5c1e-3f0a-4c55-9d7e-2a9f6f0d1a11';
const NEW = '7d1c2b3a-0000-4e00-8a00-1234567890ab';
const T0 = Date.UTC(2027, 0, 10, 12);
const DAY = 86_400_000;

class FakeDb {
  rows = new Map<string, { record: PlusRecord; version: number }>();
  events = new Set<string>();
  users = new Set<string>([ME, NEW]);
  tracked: [string, string, Record<string, unknown>][] = [];
  /** Saves that lose a race before succeeding (another save bumps the row first). */
  races = 0;
  failSave = false;

  deps(over: Partial<PlusWebhookDeps> = {}): PlusWebhookDeps {
    return {
      secret: SECRET,
      acceptTestStore: false,
      claimEvent: async (id) => {
        if (this.events.has(id)) return false;
        this.events.add(id);
        return true;
      },
      forgetEvent: async (id) => {
        this.events.delete(id);
      },
      load: async (userId) => {
        const row = this.rows.get(userId);
        return row ? { record: row.record, version: row.version } : { record: null, version: null };
      },
      save: async (userId, record, version) => {
        if (this.failSave) throw new Error('db down');
        if (!this.users.has(userId)) return 'no_user';
        if (this.races > 0) {
          this.races -= 1;
          const row = this.rows.get(userId) ?? { record: NO_PLUS, version: -1 };
          this.rows.set(userId, { record: { ...row.record, monthsPaid: row.record.monthsPaid + 1 }, version: row.version + 1 });
          return 'conflict';
        }
        const current = this.rows.get(userId)?.version ?? null;
        if (current !== version) return 'conflict';
        this.rows.set(userId, { record, version: (version ?? -1) + 1 });
        return 'saved';
      },
      track: async (userId, event, props) => {
        this.tracked.push([userId, event, props]);
      },
      ...over,
    };
  }

  record(userId = ME): PlusRecord | undefined {
    return this.rows.get(userId)?.record;
  }
}

let n = 0;
function body(type: string, extra: Record<string, unknown> = {}) {
  n += 1;
  return {
    api_version: '1.0',
    event: {
      id: `evt-${n}`,
      type,
      app_user_id: ME,
      product_id: plusProductId(1),
      period_type: 'NORMAL',
      event_timestamp_ms: T0 + n * 1000,
      expiration_at_ms: T0 + 30 * DAY,
      store: 'APP_STORE',
      environment: 'PRODUCTION',
      ...extra,
    },
  };
}

const post = (payload: unknown, auth: string | null = SECRET, method = 'POST') =>
  new Request('https://x/functions/v1/plus-webhook', {
    method,
    headers: auth ? { Authorization: auth, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(payload) : undefined,
  });

async function send(db: FakeDb, payload: unknown, deps: Partial<PlusWebhookDeps> = {}) {
  const res = await handlePlusWebhook(post(payload), db.deps(deps));
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

describe('who can call it', () => {
  it('takes the secret as is or as a bearer token, and nothing else', () => {
    expect(webhookAuthorized(SECRET, SECRET)).toBe(true);
    expect(webhookAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(webhookAuthorized(` ${SECRET} `, SECRET)).toBe(true);
    expect(webhookAuthorized(`${SECRET}x`, SECRET)).toBe(false);
    expect(webhookAuthorized('Bearer nope', SECRET)).toBe(false);
    expect(webhookAuthorized(null, SECRET)).toBe(false);
    expect(webhookAuthorized('', '')).toBe(false);
  });

  it('turns away a wrong secret, a missing one, and other methods', async () => {
    const db = new FakeDb();
    expect((await handlePlusWebhook(post(body('RENEWAL'), 'wrong'), db.deps())).status).toBe(401);
    expect((await handlePlusWebhook(post(body('RENEWAL'), null), db.deps())).status).toBe(401);
    expect((await handlePlusWebhook(post(null, SECRET, 'GET'), db.deps())).status).toBe(405);
    expect(db.rows.size).toBe(0);
  });

  it('accepts nothing until the secret is set', async () => {
    const db = new FakeDb();
    const res = await handlePlusWebhook(post(body('RENEWAL')), db.deps({ secret: undefined }));
    expect(res.status).toBe(503);
    expect(db.rows.size).toBe(0);
  });

  it('rejects a body that is not an event', async () => {
    const db = new FakeDb();
    expect((await send(db, { hello: 'there' })).status).toBe(400);
    expect((await send(db, { event: { type: 'RENEWAL' } })).status).toBe(400);
  });
});

describe('what it does with events', () => {
  it('answers the dashboard test event without touching anything', async () => {
    const db = new FakeDb();
    expect(await send(db, body('TEST'))).toEqual({ status: 200, json: { status: 'ok', test: true } });
    expect(db.rows.size).toBe(0);
  });

  it('starts a trial, then counts the first paid month and offers the first drop', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE', { period_type: 'TRIAL', expiration_at_ms: T0 + 7 * DAY }));
    expect(db.record()).toMatchObject({ active: true, trial: true, monthsPaid: 0, step: 1 });
    expect(db.tracked).toEqual([]);

    expect(await send(db, body('RENEWAL'))).toEqual({ status: 200, json: { status: 'ok' } });
    expect(db.record()).toMatchObject({ trial: false, monthsPaid: 1 });
    expect(claimableStep(db.record()!, T0)).toBe(2);
    expect(db.tracked).toEqual([[ME, 'plus_paid', { month: 1, step: 1 }]]);
  });

  it('handles each event once, however often RevenueCat sends it', async () => {
    const db = new FakeDb();
    const renewal = body('RENEWAL');
    await send(db, renewal);
    expect(await send(db, renewal)).toEqual({ status: 200, json: { status: 'duplicate' } });
    expect(db.record()?.monthsPaid).toBe(1);
  });

  it('records a claimed drop and the renewal that starts it', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE'));
    await send(db, body('PRODUCT_CHANGE', { new_product_id: plusProductId(2) }));
    expect(db.record()).toMatchObject({ step: 1, pendingStep: 2 });
    await send(db, body('RENEWAL', { product_id: plusProductId(2) }));
    expect(db.record()).toMatchObject({ step: 2, pendingStep: null, monthsPaid: 2, stepMonths: [1, 1, 0, 0, 0, 0] });
  });

  it('tracks cancels and ends with the months paid, never a price', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE'));
    await send(db, body('CANCELLATION'));
    await send(db, body('EXPIRATION'));
    expect(db.record()).toMatchObject({ active: false, monthsPaid: 1 });
    expect(db.tracked.map(([, e, p]) => [e, p])).toEqual([
      ['plus_paid', { month: 1, step: 1 }],
      ['plus_cancelled', { months: 1 }],
      ['plus_expired', { months: 1 }],
    ]);
  });

  it('finds the person in the aliases when the app user id is anonymous', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE', { app_user_id: '$RCAnonymousID:abc', aliases: ['$RCAnonymousID:abc', ME] }));
    expect(db.record()?.active).toBe(true);
  });

  it('ignores events with no Supabase user, other types, and deleted accounts', async () => {
    const db = new FakeDb();
    expect((await send(db, body('RENEWAL', { app_user_id: '$RCAnonymousID:abc' }))).json).toEqual({ status: 'ignored', reason: 'no_user' });
    expect((await send(db, body('NON_RENEWING_PURCHASE'))).json).toEqual({ status: 'ignored', reason: 'type' });
    db.users.delete(ME);
    expect((await send(db, body('RENEWAL'))).json).toEqual({ status: 'ignored', reason: 'no_user' });
    expect(db.rows.size).toBe(0);
    expect(db.tracked).toEqual([]);
  });

  it('only counts Test Store purchases when told to', async () => {
    const db = new FakeDb();
    expect((await send(db, body('RENEWAL', { store: 'TEST_STORE' }))).json).toEqual({ status: 'ignored', reason: 'test_store' });
    expect(db.rows.size).toBe(0);
    await send(db, body('RENEWAL', { store: 'TEST_STORE' }), { acceptTestStore: true });
    expect(db.record()?.monthsPaid).toBe(1);
  });
});

describe('saving', () => {
  it('reads the row again when another save got there first, keeping both changes', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE'));
    db.races = PLUS_SAVE_TRIES - 1;
    expect((await send(db, body('RENEWAL'))).status).toBe(200);
    // The racing saves each added a month, and this renewal added its own on top.
    expect(db.record()?.monthsPaid).toBe(1 + (PLUS_SAVE_TRIES - 1) + 1);
  });

  it('gives up after a few tries and lets RevenueCat retry the event', async () => {
    const db = new FakeDb();
    db.races = PLUS_SAVE_TRIES;
    const renewal = body('RENEWAL');
    expect(await send(db, renewal)).toEqual({ status: 500, json: { error: 'busy' } });
    expect(db.events.size).toBe(0);
    expect((await send(db, renewal)).status).toBe(200);
  });

  it('forgets an event it could not save, so the retry counts', async () => {
    const db = new FakeDb();
    const renewal = body('RENEWAL');
    db.failSave = true;
    expect(await send(db, renewal)).toEqual({ status: 500, json: { error: 'not_saved' } });
    db.failSave = false;
    expect((await send(db, renewal)).json).toEqual({ status: 'ok' });
    expect(db.record()?.monthsPaid).toBe(1);
  });

  it('keeps going when tracking fails', async () => {
    const db = new FakeDb();
    const res = await send(db, body('RENEWAL'), {
      track: async () => {
        throw new Error('events down');
      },
    });
    expect(res.status).toBe(200);
    expect(db.record()?.monthsPaid).toBe(1);
  });
});

describe('a subscription moving to another account', () => {
  it('moves the status and keeps the larger month count', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE'));
    await send(db, body('RENEWAL'));
    const res = await send(db, body('TRANSFER', { app_user_id: NEW, transferred_from: [ME], transferred_to: [NEW] }));
    expect(res.json).toEqual({ status: 'ok' });
    expect(db.record(NEW)).toMatchObject({ active: true, monthsPaid: 2, step: 1 });
    expect(db.record(ME)).toMatchObject({ active: false, monthsPaid: 2 });
  });

  it('ignores a transfer with no Supabase users on both sides', async () => {
    const db = new FakeDb();
    const res = await send(db, body('TRANSFER', { transferred_from: ['$RCAnonymousID:a'], transferred_to: [NEW] }));
    expect(res.json).toEqual({ status: 'ignored', reason: 'no_user' });
    expect(db.rows.size).toBe(0);
  });

  it('handles a transfer once', async () => {
    const db = new FakeDb();
    await send(db, body('INITIAL_PURCHASE'));
    const transfer = body('TRANSFER', { transferred_from: [ME], transferred_to: [NEW] });
    await send(db, transfer);
    expect((await send(db, transfer)).json).toEqual({ status: 'duplicate' });
  });
});
