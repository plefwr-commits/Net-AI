// Net AI Plus (Stage 50): one subscription whose price drops every month
// someone stays, down to a floor they keep for as long as they stay.
//
// The App Store and Google Play can't lower one person's price by themselves,
// so Plus is a ladder of six monthly plans with the same features (one
// subscription group on the App Store, six subscriptions on Google Play):
//
//   month 1 $9.99, month 2 $8.99, month 3 $7.99, month 4 $6.99,
//   month 5 $5.99, month 6 and every month after $4.99.
//
// Moving down a step is a change the person confirms ("claim your price
// drop"), and it starts at their next renewal. A trial month isn't a paid
// month. Paid months never reset, so someone who leaves and comes back starts
// at the price they earned, and someone who forgets to claim for a while
// claims the best price they've earned in one go.
//
// The plus-webhook Edge Function counts paid months from RevenueCat's events;
// this file holds the rules the server and the phone share.

export const PLUS_ENTITLEMENT = 'plus';
export const PLUS_OFFERING = 'ladder';
export const PLUS_STEPS = [1, 2, 3, 4, 5, 6] as const;
export type PlusStep = (typeof PLUS_STEPS)[number];
export const PLUS_TOP_STEP: PlusStep = 6;
export const PLUS_TRIAL_DAYS = 7;

/**
 * US prices. The stores set the real price in each country; these are for the
 * paywall before the store answers, the setup guide and the tests.
 */
export const PLUS_LADDER_USD: Readonly<Record<PlusStep, number>> = { 1: 9.99, 2: 8.99, 3: 7.99, 4: 6.99, 5: 5.99, 6: 4.99 };

/** Product ids to create in App Store Connect and Google Play. */
export const plusProductId = (step: PlusStep): string => `net_ai_plus_step_${step}`;
/** Package ids in the RevenueCat "ladder" offering. */
export const plusPackageId = (step: PlusStep): string => `step_${step}`;

export function isPlusStep(n: unknown): n is PlusStep {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= PLUS_TOP_STEP;
}

/**
 * The step in a product or package id ("net_ai_plus_step_3",
 * "net_ai_plus_step_3:monthly" on Google Play, "step_3"), or null.
 */
export function stepFromId(id: unknown): PlusStep | null {
  if (typeof id !== 'string') return null;
  const match = /step[_-]?(\d{1,2})(?!\d)/i.exec(id);
  if (!match) return null;
  const n = Number(match[1]);
  return isPlusStep(n) ? n : null;
}

/** The best step someone has earned: one down for every paid month, to the floor. */
export function earnedStep(monthsPaid: number): PlusStep {
  const months = Number.isFinite(monthsPaid) ? Math.max(0, Math.floor(monthsPaid)) : 0;
  return Math.min(PLUS_TOP_STEP, months + 1) as PlusStep;
}

/** Where someone stands with Plus. The server keeps one per person; the phone reads it. */
export interface PlusRecord {
  active: boolean;
  /** The step they're billed at now. */
  step: PlusStep | null;
  /** A cheaper step they claimed. It starts at their next renewal. */
  pendingStep: PlusStep | null;
  monthsPaid: number;
  /** Months paid at each step, step 1 first. */
  stepMonths: readonly number[];
  trial: boolean;
  willRenew: boolean;
  expiresAtMs: number | null;
  store: string | null;
  lastEventMs: number;
}

export const NO_PLUS: PlusRecord = {
  active: false,
  step: null,
  pendingStep: null,
  monthsPaid: 0,
  stepMonths: [0, 0, 0, 0, 0, 0],
  trial: false,
  willRenew: false,
  expiresAtMs: null,
  store: null,
  lastEventMs: 0,
};

const DAY_MS = 86_400_000;
/** A renewal's webhook can land a little after the old period ends. */
export const PLUS_GRACE_MS = 2 * DAY_MS;

export function isPlusActive(record: PlusRecord | null, nowMs: number): boolean {
  if (!record?.active) return false;
  return record.expiresAtMs === null || record.expiresAtMs + PLUS_GRACE_MS > nowMs;
}

/**
 * The step someone can claim now (it starts at their next renewal), or null:
 * not on Plus, not renewing, still in the trial, or already at their best.
 */
export function claimableStep(record: PlusRecord | null, nowMs: number): PlusStep | null {
  if (!record || !isPlusActive(record, nowMs) || !record.willRenew || record.trial || record.step === null) return null;
  const earned = earnedStep(record.monthsPaid);
  const current = Math.max(record.step, record.pendingStep ?? 0);
  return earned > current ? earned : null;
}

/** The step someone would start at if they bought Plus now (earned months count). */
export function startStep(record: PlusRecord | null): PlusStep {
  return earnedStep(record?.monthsPaid ?? 0);
}

/** What the next renewal will charge: the claimed step, or the current one. */
export function nextBilledStep(record: PlusRecord | null): PlusStep | null {
  if (!record?.step) return null;
  return record.pendingStep ?? record.step;
}

export type PlusPrices = Readonly<Record<PlusStep, number>>;

/** Money kept by paying less than the month-1 price, in the prices' own currency. */
export function savedSoFar(stepMonths: readonly number[], prices: PlusPrices): number {
  let saved = 0;
  for (const step of PLUS_STEPS) {
    const months = Math.max(0, Math.floor(stepMonths[step - 1] ?? 0));
    saved += months * Math.max(0, prices[1] - prices[step]);
  }
  return Math.round(saved * 100) / 100;
}

/** How much less each month costs at a step than at the start (0..1). */
export function dropShare(step: PlusStep, prices: PlusPrices): number {
  if (prices[1] <= 0) return 0;
  return Math.max(0, Math.min(1, (prices[1] - prices[step]) / prices[1]));
}

/**
 * Paid months from the store's own dates, for when the server hasn't heard
 * yet. A trial is never a paid month; otherwise every month between the first
 * purchase and the latest renewal counts, and the latest one too.
 */
export function estimateMonthsPaid(input: { periodType: string | null; originalPurchaseMs: number; latestPurchaseMs: number }): number {
  if (input.periodType === 'TRIAL') return 0;
  const span = Math.max(0, input.latestPurchaseMs - input.originalPurchaseMs);
  // A trial week (and short months) sit inside the 10-day slack.
  return Math.floor((span + 10 * DAY_MS) / (30.44 * DAY_MS)) + 1;
}

// ------------------------------------------------------------ webhook events

/** The RevenueCat events that change a record. Anything else is acknowledged and left alone. */
export const PLUS_EVENT_TYPES = [
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',
  'CANCELLATION',
  'UNCANCELLATION',
  'EXPIRATION',
  'BILLING_ISSUE',
  'SUBSCRIPTION_PAUSED',
  'TRANSFER',
  'TEST',
] as const;
export type PlusEventType = (typeof PLUS_EVENT_TYPES)[number];

export interface PlusEvent {
  id: string;
  type: PlusEventType | 'OTHER';
  /** Supabase user ids named by the event, the app user id first. */
  userIds: string[];
  productId: string | null;
  newProductId: string | null;
  periodType: string | null;
  expirationAtMs: number | null;
  eventMs: number;
  store: string | null;
  environment: string | null;
  transferredFrom: string[];
  transferredTo: string[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (v: unknown, max = 200): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);
const ms = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : null);

function userIds(...values: unknown[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    for (const id of Array.isArray(value) ? value : [value]) {
      if (typeof id === 'string' && UUID.test(id) && !out.includes(id.toLowerCase())) out.push(id.toLowerCase());
    }
  }
  return out;
}

/** The parts of a RevenueCat webhook body the record needs, or null if it isn't one. */
export function cleanPlusEvent(body: unknown): PlusEvent | null {
  if (!body || typeof body !== 'object') return null;
  const event = (body as { event?: unknown }).event;
  if (!event || typeof event !== 'object') return null;
  const e = event as Record<string, unknown>;
  const id = text(e.id);
  const rawType = text(e.type, 60);
  if (!id || !rawType) return null;
  const type = (PLUS_EVENT_TYPES as readonly string[]).includes(rawType) ? (rawType as PlusEventType) : 'OTHER';
  return {
    id,
    type,
    userIds: userIds(e.app_user_id, e.original_app_user_id, e.aliases),
    productId: text(e.product_id),
    newProductId: text(e.new_product_id),
    periodType: text(e.period_type, 20),
    expirationAtMs: ms(e.expiration_at_ms),
    eventMs: ms(e.event_timestamp_ms) ?? ms(e.purchased_at_ms) ?? 0,
    store: text(e.store, 40),
    environment: text(e.environment, 20),
    transferredFrom: userIds(e.transferred_from),
    transferredTo: userIds(e.transferred_to),
  };
}

/** Events the record listens to; the rest are acknowledged and left alone. */
export function changesRecord(event: PlusEvent): boolean {
  return event.type !== 'OTHER' && event.type !== 'TEST' && event.type !== 'TRANSFER';
}

/** Whether an event is a newly paid month (a trial conversion counts; a trial start doesn't). */
export function isPaidMonth(event: PlusEvent): boolean {
  return (event.type === 'INITIAL_PURCHASE' || event.type === 'RENEWAL') && event.periodType !== 'TRIAL';
}

/** One event applied to someone's record. Status from an older event never overwrites a newer one. */
export function applyPlusEvent(previous: PlusRecord | null, event: PlusEvent): PlusRecord {
  const before = previous ?? NO_PLUS;
  let next: PlusRecord = before;
  switch (event.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL': {
      const step = stepFromId(event.productId) ?? before.step ?? 1;
      const paid = isPaidMonth(event);
      const stepMonths = PLUS_STEPS.map((s) => Math.max(0, before.stepMonths[s - 1] ?? 0) + (paid && s === step ? 1 : 0));
      next = {
        ...before,
        active: true,
        step,
        // A renewal starts any claimed step; one that didn't leaves nothing pending, so it can be claimed again.
        pendingStep: null,
        monthsPaid: before.monthsPaid + (paid ? 1 : 0),
        stepMonths,
        trial: event.periodType === 'TRIAL',
        willRenew: true,
        expiresAtMs: event.expirationAtMs ?? before.expiresAtMs,
        store: event.store ?? before.store,
      };
      break;
    }
    case 'PRODUCT_CHANGE': {
      const to = stepFromId(event.newProductId);
      next = { ...before, pendingStep: to !== null && to !== before.step ? to : null };
      break;
    }
    case 'CANCELLATION':
      // A refund ends access at once, and the event says when.
      next = { ...before, willRenew: false, expiresAtMs: event.expirationAtMs ?? before.expiresAtMs };
      break;
    case 'UNCANCELLATION':
      next = { ...before, willRenew: true };
      break;
    case 'SUBSCRIPTION_PAUSED':
      next = { ...before, willRenew: false };
      break;
    case 'BILLING_ISSUE':
      // Access holds through the store's grace period, which the event's expiration covers.
      next = { ...before, expiresAtMs: event.expirationAtMs ?? before.expiresAtMs };
      break;
    case 'EXPIRATION':
      next = { ...before, active: false, willRenew: false, pendingStep: null, trial: false, expiresAtMs: event.expirationAtMs ?? before.expiresAtMs };
      break;
    default:
      return before;
  }
  const stale = event.eventMs > 0 && event.eventMs < before.lastEventMs;
  if (stale) return { ...before, monthsPaid: next.monthsPaid, stepMonths: next.stepMonths };
  return { ...next, lastEventMs: Math.max(before.lastEventMs, event.eventMs) };
}

/**
 * A subscription moved to another account (Restore purchases on a new
 * account). The new owner gets its status and keeps whichever paid more
 * months; the old owner keeps their months but loses the status.
 */
export function transferPlus(from: PlusRecord | null, to: PlusRecord | null): { from: PlusRecord; to: PlusRecord } {
  const source = from ?? NO_PLUS;
  const target = to ?? NO_PLUS;
  const moreMonths = source.monthsPaid > target.monthsPaid ? source : target;
  return {
    to: {
      ...target,
      active: source.active || target.active,
      step: source.active ? source.step : target.step,
      pendingStep: source.active ? source.pendingStep : target.pendingStep,
      trial: source.active ? source.trial : target.trial,
      willRenew: source.active ? source.willRenew : target.willRenew,
      expiresAtMs: source.active ? source.expiresAtMs : target.expiresAtMs,
      store: source.active ? source.store : target.store,
      monthsPaid: moreMonths.monthsPaid,
      stepMonths: moreMonths.stepMonths,
      lastEventMs: Math.max(source.lastEventMs, target.lastEventMs),
    },
    from: { ...source, active: false, willRenew: false, pendingStep: null, trial: false },
  };
}

/** A database row (plus_subscriptions) as a record. */
export function recordFromRow(row: Record<string, unknown> | null | undefined): PlusRecord | null {
  if (!row) return null;
  const step = Number(row.step);
  const pending = Number(row.pending_step);
  const months = Array.isArray(row.step_months) ? row.step_months.map((m) => Math.max(0, Math.floor(Number(m) || 0))) : [];
  const expires = typeof row.expires_at === 'string' ? Date.parse(row.expires_at) : NaN;
  return {
    active: row.active === true,
    step: isPlusStep(step) ? step : null,
    pendingStep: isPlusStep(pending) ? pending : null,
    monthsPaid: Math.max(0, Math.floor(Number(row.months_paid) || 0)),
    stepMonths: PLUS_STEPS.map((s) => months[s - 1] ?? 0),
    trial: row.trial === true,
    willRenew: row.will_renew === true,
    expiresAtMs: Number.isFinite(expires) ? expires : null,
    store: typeof row.store === 'string' ? row.store : null,
    lastEventMs: Math.max(0, Math.floor(Number(row.last_event_ms) || 0)),
  };
}

/** A record as a plus_subscriptions row. */
export function rowFromRecord(userId: string, record: PlusRecord, nowMs: number): Record<string, unknown> {
  return {
    user_id: userId,
    active: record.active,
    step: record.step,
    pending_step: record.pendingStep,
    months_paid: record.monthsPaid,
    step_months: PLUS_STEPS.map((s) => record.stepMonths[s - 1] ?? 0),
    trial: record.trial,
    will_renew: record.willRenew,
    expires_at: record.expiresAtMs === null ? null : new Date(record.expiresAtMs).toISOString(),
    store: record.store ? record.store.slice(0, 40) : null,
    last_event_ms: record.lastEventMs,
    updated_at: new Date(nowMs).toISOString(),
  };
}
