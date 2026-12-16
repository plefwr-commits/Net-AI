// Stage 50: Net AI Plus on the phone. It puts together what the store says
// (through RevenueCat: on Plus or not, the plan, the renewal), what the server
// counted (plus_subscriptions: paid months and a claimed price drop), and a
// little kept on this phone for each account: a price drop claimed here
// before the server hears of it, and the day the Home card was put off.
//
// With no store key for this device (the web link, or before the stores are
// set up) Plus shows as a preview: the staircase and what Plus gives, but
// nothing to buy.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import {
  claimableStep,
  estimateMonthsPaid,
  isPlusActive,
  isPlusStep,
  NO_PLUS,
  PLUS_GRACE_MS,
  PLUS_LADDER_USD,
  PLUS_STEPS,
  type PlusRecord,
  type PlusStep,
  plusProductId,
  recordFromRow,
  savedSoFar,
  startStep,
  stepFromId,
} from '@core/plus.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId, useSession } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { giftedPlusUntil } from '@/invites/invites.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { createStore, useStore } from '@/state/store.ts';

import { purchases } from './purchases';
import type { PlusCustomer, PlusPackage } from './purchaseTypes.ts';

const KEY = 'net-ai/plus/v1';
const key = (userId: string) => `${KEY}/${userId}`;
const COLUMNS = 'active, step, pending_step, months_paid, step_months, trial, will_renew, expires_at, store, last_event_ms';

export interface PlusLocal {
  /** A price drop claimed on this phone, until the renewal it starts at. */
  claimed: { step: PlusStep; untilMs: number | null } | null;
  /** The app day the Home card was put off ("Later"). */
  laterDay: string | null;
}

const NO_LOCAL: PlusLocal = { claimed: null, laterDay: null };

export type PlusOutcome =
  | { kind: 'bought'; trial: boolean }
  | { kind: 'claimed'; step: PlusStep }
  | { kind: 'restored'; found: boolean }
  | { kind: 'failed' }
  | { kind: 'pending' };

export interface PlusState {
  userId: string | null;
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
  packages: readonly PlusPackage[];
  customer: PlusCustomer | null;
  server: PlusRecord | null;
  local: PlusLocal;
  busy: 'buy' | 'claim' | 'restore' | null;
  outcome: PlusOutcome | null;
}

const EMPTY: PlusState = { userId: null, status: 'idle', packages: [], customer: null, server: null, local: NO_LOCAL, busy: null, outcome: null };

export const plusStore = createStore<PlusState>(EMPTY);

// ------------------------------------------------------------ the view

export interface PlusView {
  /** Plus can be bought on this device. False shows the preview. */
  offered: boolean;
  loading: boolean;
  /** Offered, but the store couldn't be reached. */
  unavailable: boolean;
  record: PlusRecord;
  active: boolean;
  trial: boolean;
  /** The step billed now, and at the next renewal. */
  step: PlusStep | null;
  nextStep: PlusStep | null;
  claimable: PlusStep | null;
  /** The step buying now starts at (paid months still count). */
  startAt: PlusStep;
  /** Paid months so far (0 in the trial). */
  months: number;
  prices: Readonly<Record<PlusStep, number>>;
  labels: Readonly<Record<PlusStep, string>>;
  currency: string;
  /** A free trial this person can get on the plan they'd start at. */
  trialDays: number | null;
  /** Kept by paying less than month 1, once the server has counted. */
  saved: number | null;
  managementUrl: string | null;
  busy: PlusState['busy'];
  outcome: PlusOutcome | null;
  laterDay: string | null;
}

/** Dollars and cents in the store's currency: (3, "USD") -> "$3.00". */
export function money(amount: number, currency: string): string {
  const value = Math.max(0, amount);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(value);
  } catch {
    return `${currency === 'USD' || !currency ? '$' : `${currency} `}${value.toFixed(2)}`;
  }
}

/** "Jan 9", in this phone's time. */
export function shortDate(ms: number): string {
  const d = new Date(ms);
  return copy.time.shortDate(d.getMonth() + 1, d.getDate());
}

/** The store's record, the server's count and this phone's claim, together. */
export function mergeRecord(server: PlusRecord | null, customer: PlusCustomer | null, local: PlusLocal, nowMs: number): PlusRecord {
  let record = server ?? NO_PLUS;
  if (customer) {
    const step = stepFromId(customer.productId);
    const estimated =
      customer.originalPurchaseMs && customer.latestPurchaseMs
        ? estimateMonthsPaid({ periodType: customer.periodType, originalPurchaseMs: customer.originalPurchaseMs, latestPurchaseMs: customer.latestPurchaseMs })
        : 0;
    record = {
      ...record,
      active: customer.active,
      step: step ?? record.step,
      trial: customer.active && customer.periodType === 'TRIAL',
      willRenew: customer.willRenew,
      expiresAtMs: customer.expiresAtMs ?? record.expiresAtMs,
      monthsPaid: server ? server.monthsPaid : estimated,
    };
  }
  // A renewal already started the claimed step.
  if (record.pendingStep !== null && record.step !== null && record.pendingStep <= record.step) record = { ...record, pendingStep: null };
  const claim = local.claimed;
  if (
    claim &&
    record.active &&
    record.step !== null &&
    claim.step > record.step &&
    claim.step > (record.pendingStep ?? 0) &&
    (claim.untilMs === null || claim.untilMs + PLUS_GRACE_MS > nowMs)
  ) {
    record = { ...record, pendingStep: claim.step };
  }
  return record;
}

export function plusView(state: PlusState, nowMs: number, offered: boolean = purchases.offered()): PlusView {
  const record = mergeRecord(state.server, state.customer, state.local, nowMs);
  const byStep = new Map(state.packages.map((p) => [p.step, p]));
  const currency = state.packages[0]?.currency ?? 'USD';
  const prices = {} as Record<PlusStep, number>;
  const labels = {} as Record<PlusStep, string>;
  for (const step of PLUS_STEPS) {
    const pkg = byStep.get(step);
    prices[step] = pkg?.price ?? PLUS_LADDER_USD[step];
    labels[step] = pkg?.priceString ?? money(PLUS_LADDER_USD[step], 'USD');
  }
  const active = isPlusActive(record, nowMs);
  const startAt = startStep(record);
  return {
    offered,
    loading: offered && (state.status === 'idle' || state.status === 'loading'),
    unavailable: offered && state.status === 'unavailable',
    record,
    active,
    trial: active && record.trial,
    step: active ? record.step : null,
    nextStep: active ? (record.pendingStep ?? record.step) : null,
    claimable: offered ? claimableStep(record, nowMs) : null,
    startAt,
    months: record.monthsPaid,
    prices,
    labels,
    currency,
    trialDays: startAt === 1 && record.monthsPaid === 0 ? (byStep.get(1)?.trialDays ?? null) : null,
    saved: state.server ? savedSoFar(record.stepMonths, prices) : null,
    managementUrl: state.customer?.managementUrl ?? null,
    busy: state.busy,
    outcome: state.outcome,
    laterDay: state.local.laterDay,
  };
}

// ------------------------------------------------------------ loading

function parseLocal(raw: string | null): PlusLocal {
  if (!raw) return NO_LOCAL;
  try {
    const value = JSON.parse(raw) as Partial<PlusLocal>;
    const claimed = value.claimed && isPlusStep(value.claimed.step) ? { step: value.claimed.step, untilMs: typeof value.claimed.untilMs === 'number' ? value.claimed.untilMs : null } : null;
    return { claimed, laterDay: typeof value.laterDay === 'string' ? value.laterDay : null };
  } catch {
    return NO_LOCAL;
  }
}

function saveLocal(local: PlusLocal): void {
  const userId = currentUserId();
  plusStore.set((s) => ({ ...s, local }));
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(local)).catch(() => {});
}

async function fetchServer(userId: string): Promise<PlusRecord | null> {
  try {
    const { data, error } = await getSupabase().from('plus_subscriptions').select(COLUMNS).eq('user_id', userId).maybeSingle();
    return error ? null : recordFromRow(data as Record<string, unknown> | null);
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;
let listeningFor: string | null = null;
let stopListening: () => void = () => {};

function listen(userId: string): void {
  if (listeningFor === userId) return;
  stopListening();
  listeningFor = userId;
  stopListening = purchases.onChange((customer) => {
    if (plusStore.get().userId === userId) plusStore.set((s) => ({ ...s, customer }));
  });
}

/** Loads Plus for whoever is signed in (once; `force` loads again). */
export function loadPlus(force = false): Promise<void> {
  const userId = currentUserId();
  if (!userId) return Promise.resolve();
  const state = plusStore.get();
  if (!force && state.userId === userId && state.status !== 'idle') return loading ?? Promise.resolve();
  loading ??= (async () => {
    const local = parseLocal(await AsyncStorage.getItem(key(userId)).catch(() => null));
    plusStore.set((s) => (s.userId === userId ? { ...s, status: 'loading', local } : { ...EMPTY, userId, status: 'loading', local }));
    if (!purchases.offered()) {
      plusStore.set((s) => ({ ...s, status: 'ready' }));
      return;
    }
    if (!(await purchases.start(userId))) {
      plusStore.set((s) => ({ ...s, status: 'unavailable' }));
      return;
    }
    listen(userId);
    const [packages, customer, server] = await Promise.all([
      purchases.packages().catch((): PlusPackage[] => []),
      purchases.customer().catch((): PlusCustomer | null => null),
      fetchServer(userId),
    ]);
    if (currentUserId() !== userId) return;
    plusStore.set((s) => ({ ...s, status: packages.length > 0 ? 'ready' : 'unavailable', packages, customer, server }));
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** Plus for whoever is signed in, loading it the first time. */
export function usePlus(nowMs: number): PlusView {
  const state = useStore(plusStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadPlus();
  }, [userId]);
  return plusView(state.userId === userId ? state : EMPTY, nowMs);
}

/** Whether whoever is signed in has bought Plus and it's on right now. */
export function plusActiveNow(nowMs: number = Date.now()): boolean {
  const state = plusStore.get();
  return state.userId !== null && state.userId === currentUserId() && plusView(state, nowMs).active;
}

/** Whether bought Plus is on, following the store without loading anything (Stage 57). */
export function usePlusBought(nowMs: number): boolean {
  const state = useStore(plusStore);
  const userId = useSession().userId;
  return state.userId !== null && state.userId === userId && plusView(state, nowMs).active;
}

/** Whether Plus is on right now, bought or a month from a friend's invite (Stage 57). */
export function plusOnNow(nowMs: number = Date.now()): boolean {
  return plusActiveNow(nowMs) || giftedPlusUntil(nowMs) !== null;
}

// ------------------------------------------------------------ actions

function currentProductId(view: PlusView, state: PlusState): string | null {
  if (!view.active) return null;
  return state.customer?.productId ?? (view.step ? plusProductId(view.step) : null);
}

/** Starts Plus (the trial, when they can have one) at the price they've earned. */
export async function buyPlus(from: string): Promise<void> {
  const state = plusStore.get();
  const view = plusView(state, Date.now());
  if (!view.offered || state.busy) return;
  const step = view.startAt;
  plusStore.set((s) => ({ ...s, busy: 'buy', outcome: null }));
  const result = await purchases.buy(step, currentProductId(view, state));
  if (result.status === 'bought') {
    const trial = result.customer.periodType === 'TRIAL';
    track('plus_started', { step, trial, from });
    plusStore.set((s) => ({ ...s, busy: null, customer: result.customer, outcome: { kind: 'bought', trial } }));
    const userId = currentUserId();
    if (userId) void fetchServer(userId).then((server) => plusStore.set((s) => (s.userId === userId && server ? { ...s, server } : s)));
    return;
  }
  plusStore.set((s) => ({ ...s, busy: null, outcome: result.status === 'cancelled' ? null : { kind: result.status } }));
}

/** Claims the price drop they've earned. It starts at their next renewal. */
export async function claimPriceDrop(): Promise<void> {
  const state = plusStore.get();
  const view = plusView(state, Date.now());
  const step = view.claimable;
  if (step === null || state.busy) return;
  plusStore.set((s) => ({ ...s, busy: 'claim', outcome: null }));
  const result = await purchases.buy(step, currentProductId(view, state));
  if (result.status === 'bought') {
    track('plus_price_claimed', { step });
    plusStore.set((s) => ({ ...s, busy: null, customer: result.customer, outcome: { kind: 'claimed', step } }));
    saveLocal({ ...plusStore.get().local, claimed: { step, untilMs: view.record.expiresAtMs } });
    return;
  }
  plusStore.set((s) => ({ ...s, busy: null, outcome: result.status === 'cancelled' ? null : { kind: result.status } }));
}

export async function restorePlus(): Promise<void> {
  if (!purchases.offered() || plusStore.get().busy) return;
  plusStore.set((s) => ({ ...s, busy: 'restore', outcome: null }));
  try {
    const customer = await purchases.restore();
    track('plus_restored', { found: customer.active });
    plusStore.set((s) => ({ ...s, busy: null, customer, outcome: { kind: 'restored', found: customer.active } }));
  } catch {
    plusStore.set((s) => ({ ...s, busy: null, outcome: { kind: 'failed' } }));
  }
}

export async function managePlus(): Promise<void> {
  await purchases.manage(plusStore.get().customer?.managementUrl ?? null);
}

/** "Later" on the Home card: back tomorrow. */
export function putOffPriceDrop(day: string): void {
  saveLocal({ ...plusStore.get().local, laterDay: day });
}

export function clearPlusOutcome(): void {
  plusStore.set((s) => (s.outcome ? { ...s, outcome: null } : s));
}

export async function clearPlus(userId: string | null, options: { erase: boolean }): Promise<void> {
  stopListening();
  stopListening = () => {};
  listeningFor = null;
  plusStore.set(EMPTY);
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
