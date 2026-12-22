// Stage 52: carries out what Siri, the Apple Watch and the app icon ask for,
// with the app's own actions (a usual logs exactly like the Log screen's usual
// row, a glass of water like the Health card). Each request is written down
// once it is done (handled.ts), so one that arrives twice is never done twice.
// What a request needs that isn't there yet (signed out, data still loading)
// waits for the next try; a request that can never work is let go.

import { toAppDay } from '@core/days.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { findUsuals, type Usual } from '@core/usuals.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { loadWater, setGlasses, waterStore } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { getOutbox } from '@/offline/index.ts';
import { profileStore } from '@/profile/profile.ts';

import { markHandled, wasHandled } from './handled.ts';
import { waterTargetToday } from './siriSummary.ts';

/** What the system hands over (expo-app-intents' AppIntentInvocation). */
export interface Invocation {
  id: string;
  name: string;
  params: Record<string, unknown>;
  createdAt: number;
}

export type Source = 'siri' | 'watch' | 'icon';

export const OPEN_ROUTES = {
  home: '/home',
  log: '/log',
  say: '/say',
  checkin: '/checkin',
  report: '/report',
  health: '/health',
} as const;
export type OpenTarget = keyof typeof OPEN_ROUTES;
export type Route = (typeof OPEN_ROUTES)[OpenTarget];

export type Outcome =
  /** Done: let it go, and open this screen if one is named. */
  | { kind: 'done'; go?: Route }
  /** Can never work (gone, too old, unknown): let it go. */
  | { kind: 'drop' }
  /** Not yet (signed out, data loading): keep it for the next try. */
  | { kind: 'keep' };

/** A request older than this is let go rather than logged into a long-gone day. */
export const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
/** Enough to find any usual Siri or the watch was shown. */
const USUAL_SEARCH = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined);

/** When it was asked: the watch sends the time of the tap, which can be well before it arrives. */
function askedAt(inv: Invocation, nowMs: number): number {
  const at = inv.params.at;
  const created = Math.min(inv.createdAt, nowMs);
  return typeof at === 'number' && Number.isFinite(at) && at > 0 ? Math.min(at, created) : created;
}

function sourceOf(params: Record<string, unknown>): Source {
  return params.from === 'watch' ? 'watch' : params.from === 'icon' ? 'icon' : 'siri';
}

function isOpenTarget(v: unknown): v is OpenTarget {
  return typeof v === 'string' && (Object.keys(OPEN_ROUTES) as string[]).includes(v);
}

/** Everything the phone knows right now, or null while it isn't ready to act. */
function appNow(nowMs: number) {
  const userId = currentUserId();
  const profile = profileStore.get();
  const home = homeDataStore.get();
  const outbox = getOutbox();
  if (!userId || !profile || !outbox || !home.server) return null;
  const timeZone = deviceTimeZone();
  const merged = mergeLocal(home.server, outbox.ops(), timeZone);
  return { profile, merged, timeZone, today: toAppDay(nowMs, timeZone).date };
}

function logUsualMeal(usual: Usual, id: string | undefined, atMs: number, nowMs: number, timeZone: string) {
  const asked = toAppDay(atMs, timeZone);
  const input = {
    foodName: usual.foodName,
    portion: usual.portion,
    servings: usual.servings,
    caloriesPerServing: usual.caloriesPerServing,
    proteinGPerServing: usual.proteinGPerServing,
    isEstimate: usual.isEstimate,
    source: 'recent' as const,
    plants: usual.plants,
    fiberGPerServing: usual.fiberGPerServing,
    ...(id ? { id } : {}),
  };
  // Asked before 2am and carried out after: it belongs to the day it was asked on.
  if (asked.date !== toAppDay(nowMs, timeZone).date) return logMeal(input, { day: asked.date, atMs });
  return logMeal({ ...input, loggedAtMs: atMs });
}

async function logUsual(inv: Invocation, nowMs: number): Promise<Outcome> {
  const key = str(inv.params.usual);
  const from = sourceOf(inv.params);
  if (!key) return { kind: 'drop' };
  const app = appNow(nowMs);
  if (!app) return { kind: 'keep' };
  const wid = str(inv.params.wid);
  const raw = wid ?? inv.id;
  const mealId = UUID.test(raw) ? raw.toLowerCase() : undefined;
  // Already logged (the app stopped before it could note the request as done).
  // Siri and the app icon open the app for this: land on Today, where the ring fills.
  const land = from === 'watch' ? {} : { go: OPEN_ROUTES.home };
  if (mealId && app.merged.meals.has(mealId)) return { kind: 'done', ...land };
  const usual = findUsuals([...app.merged.meals.values()], nowMs, app.timeZone, USUAL_SEARCH).find((u) => u.key === key);
  if (!usual) return { kind: 'drop' };
  const atMs = askedAt(inv, nowMs);
  const meal = logUsualMeal(usual, mealId, atMs, nowMs, app.timeZone);
  if (!meal) return { kind: 'keep' };
  track('shortcut_used', { action: 'log_usual', from });
  return { kind: 'done', ...land };
}

async function addWater(inv: Invocation, nowMs: number): Promise<Outcome> {
  const from = sourceOf(inv.params);
  const app = appNow(nowMs);
  if (!app) return { kind: 'keep' };
  // A glass from before 2am belongs to a day that is over: let it go.
  if (toAppDay(askedAt(inv, nowMs), app.timeZone).date !== app.today) return { kind: 'drop' };
  if (waterStore.get().date !== app.today) await loadWater(app.today);
  await setGlasses(app.today, waterStore.get().glasses + 1, waterTargetToday(app.profile, app.merged, app.today));
  track('shortcut_used', { action: 'water', from });
  return { kind: 'done', ...(from === 'icon' ? { go: OPEN_ROUTES.health } : {}) };
}

function open(inv: Invocation): Outcome {
  const to = inv.params.to;
  if (!isOpenTarget(to)) return { kind: 'drop' };
  // Signed out: the app opens to setup or sign in on its own.
  if (!currentUserId() || !profileStore.get()) return { kind: 'drop' };
  track('shortcut_used', { action: 'open', to, from: sourceOf(inv.params) });
  return { kind: 'done', go: OPEN_ROUTES[to] };
}

async function run(inv: Invocation, nowMs: number): Promise<Outcome> {
  switch (inv.name) {
    case 'logUsual':
      return logUsual(inv, nowMs);
    case 'addWater':
      return addWater(inv, nowMs);
    case 'open':
      return open(inv);
    default:
      // From a newer or older build: keep it a while in case this build learns it, then let it go.
      return nowMs - inv.createdAt > MAX_AGE_MS ? { kind: 'drop' } : { kind: 'keep' };
  }
}

/**
 * Carries out one request at most once. Returns what to do with it: let it go
 * (and maybe open a screen), or keep it for the next try.
 */
export async function handleInvocation(inv: Invocation, nowMs: number = Date.now()): Promise<Outcome> {
  const wid = str(inv.params.wid);
  if (await wasHandled(inv.id, wid)) return { kind: 'drop' };
  const outcome = nowMs - askedAt(inv, nowMs) > MAX_AGE_MS ? ({ kind: 'drop' } as const) : await run(inv, nowMs);
  if (outcome.kind !== 'keep') await markHandled(inv.id, wid, nowMs);
  return outcome;
}
