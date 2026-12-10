// Stage 50: Net AI Plus. The price ladder, the step someone has earned (one
// down for every paid month, never reset), when a drop can be claimed, money
// saved, the phone's estimate of paid months, and RevenueCat's events applied
// to a record (trials, renewals, claimed drops, cancels, refunds, expiry, old
// events arriving late, and a subscription moving to another account).

import {
  applyPlusEvent,
  changesRecord,
  claimableStep,
  cleanPlusEvent,
  dropShare,
  earnedStep,
  estimateMonthsPaid,
  isPaidMonth,
  isPlusActive,
  isPlusStep,
  nextBilledStep,
  NO_PLUS,
  PLUS_GRACE_MS,
  PLUS_LADDER_USD,
  PLUS_STEPS,
  PLUS_TOP_STEP,
  type PlusEvent,
  type PlusRecord,
  plusPackageId,
  plusProductId,
  recordFromRow,
  rowFromRecord,
  savedSoFar,
  startStep,
  stepFromId,
  transferPlus,
} from '@core/plus.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 10, 12);
const USER = '0b6f5c1e-3f0a-4c55-9d7e-2a9f6f0d1a11';
const OTHER = '7d1c2b3a-0000-4e00-8a00-1234567890ab';

let n = 0;
function event(type: string, extra: Record<string, unknown> = {}): PlusEvent {
  n += 1;
  const cleaned = cleanPlusEvent({
    event: {
      id: `evt-${n}`,
      type,
      app_user_id: USER,
      product_id: plusProductId(1),
      period_type: 'NORMAL',
      event_timestamp_ms: T0 + n * 1000,
      store: 'APP_STORE',
      environment: 'PRODUCTION',
      ...extra,
    },
  });
  if (!cleaned) throw new Error('bad event');
  return cleaned;
}

function run(...events: PlusEvent[]): PlusRecord {
  return events.reduce<PlusRecord>((record, e) => applyPlusEvent(record, e), NO_PLUS);
}

describe('the ladder', () => {
  it('drops a dollar a month from $9.99 to a $4.99 floor', () => {
    expect(PLUS_STEPS).toEqual([1, 2, 3, 4, 5, 6]);
    expect(PLUS_STEPS.map((s) => PLUS_LADDER_USD[s])).toEqual([9.99, 8.99, 7.99, 6.99, 5.99, 4.99]);
    for (const s of PLUS_STEPS.slice(1)) expect(PLUS_LADDER_USD[s]).toBeLessThan(PLUS_LADDER_USD[(s - 1) as 1]);
  });

  it('names the store products and RevenueCat packages', () => {
    expect(plusProductId(3)).toBe('net_ai_plus_step_3');
    expect(plusPackageId(6)).toBe('step_6');
  });

  it('reads the step from product and package ids, including Google Play base plans', () => {
    expect(stepFromId('net_ai_plus_step_3')).toBe(3);
    expect(stepFromId('net_ai_plus_step_3:monthly')).toBe(3);
    expect(stepFromId('step_6')).toBe(6);
    expect(stepFromId('STEP-2')).toBe(2);
    expect(stepFromId('step_7')).toBeNull();
    expect(stepFromId('step_12')).toBeNull();
    expect(stepFromId('step_0')).toBeNull();
    expect(stepFromId('$rc_monthly')).toBeNull();
    expect(stepFromId(null)).toBeNull();
    expect(stepFromId(3)).toBeNull();
  });

  it('knows a step when it sees one', () => {
    expect(isPlusStep(1)).toBe(true);
    expect(isPlusStep(6)).toBe(true);
    expect(isPlusStep(0)).toBe(false);
    expect(isPlusStep(7)).toBe(false);
    expect(isPlusStep(2.5)).toBe(false);
    expect(isPlusStep('2')).toBe(false);
  });
});

describe('the step someone has earned', () => {
  it('goes down one step for each paid month, to the floor', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 30].map(earnedStep)).toEqual([1, 2, 3, 4, 5, 6, 6, 6]);
  });

  it('treats nonsense as no months', () => {
    expect(earnedStep(-3)).toBe(1);
    expect(earnedStep(Number.NaN)).toBe(1);
    expect(earnedStep(2.9)).toBe(3);
  });

  it('is where someone starts again when they come back', () => {
    expect(startStep(null)).toBe(1);
    expect(startStep({ ...NO_PLUS, monthsPaid: 4 })).toBe(5);
    expect(startStep({ ...NO_PLUS, monthsPaid: 12 })).toBe(PLUS_TOP_STEP);
  });
});

describe('being on Plus', () => {
  const on: PlusRecord = { ...NO_PLUS, active: true, step: 1, willRenew: true, expiresAtMs: T0 + 30 * DAY };

  it('lasts through a short grace after the period ends, for a late renewal', () => {
    expect(isPlusActive(on, T0)).toBe(true);
    expect(isPlusActive(on, T0 + 30 * DAY + PLUS_GRACE_MS - 1)).toBe(true);
    expect(isPlusActive(on, T0 + 30 * DAY + PLUS_GRACE_MS)).toBe(false);
    expect(isPlusActive({ ...on, expiresAtMs: null }, T0 + 400 * DAY)).toBe(true);
    expect(isPlusActive({ ...on, active: false }, T0)).toBe(false);
    expect(isPlusActive(null, T0)).toBe(false);
  });

  it('can claim a drop once a month is paid, and only the best one earned', () => {
    expect(claimableStep(on, T0)).toBeNull();
    expect(claimableStep({ ...on, monthsPaid: 1 }, T0)).toBe(2);
    // Forgot to claim for three months: one claim takes them straight to the best price.
    expect(claimableStep({ ...on, monthsPaid: 4 }, T0)).toBe(5);
    expect(claimableStep({ ...on, step: 6, monthsPaid: 20 }, T0)).toBeNull();
  });

  it('has nothing to claim in a trial, when not renewing, when off Plus, or once claimed', () => {
    const paid = { ...on, monthsPaid: 1 };
    expect(claimableStep({ ...paid, trial: true }, T0)).toBeNull();
    expect(claimableStep({ ...paid, willRenew: false }, T0)).toBeNull();
    expect(claimableStep({ ...paid, active: false }, T0)).toBeNull();
    expect(claimableStep({ ...paid, step: null }, T0)).toBeNull();
    expect(claimableStep({ ...paid, pendingStep: 2 }, T0)).toBeNull();
    expect(claimableStep({ ...paid, monthsPaid: 2, pendingStep: 2 }, T0)).toBe(3);
    expect(claimableStep(null, T0)).toBeNull();
  });

  it('bills the claimed step at the next renewal', () => {
    expect(nextBilledStep({ ...on, pendingStep: 3 })).toBe(3);
    expect(nextBilledStep(on)).toBe(1);
    expect(nextBilledStep(NO_PLUS)).toBeNull();
  });
});

describe('money saved', () => {
  it('adds up what each month cost less than the first price', () => {
    expect(savedSoFar([1, 1, 1, 0, 0, 0], PLUS_LADDER_USD)).toBe(3);
    expect(savedSoFar([1, 1, 1, 1, 1, 7], PLUS_LADDER_USD)).toBe(45);
    expect(savedSoFar([5, 0, 0, 0, 0, 0], PLUS_LADDER_USD)).toBe(0);
    expect(savedSoFar([], PLUS_LADDER_USD)).toBe(0);
    expect(savedSoFar([-2, 2.7, 0, 0, 0, 0], PLUS_LADDER_USD)).toBe(2);
  });

  it('shows how far down each step is', () => {
    expect(dropShare(1, PLUS_LADDER_USD)).toBe(0);
    expect(dropShare(6, PLUS_LADDER_USD)).toBeCloseTo(0.5, 2);
    expect(dropShare(3, { ...PLUS_LADDER_USD, 1: 0 })).toBe(0);
  });
});

describe("the phone's estimate of paid months", () => {
  it('counts the first month and each renewal after it, never a trial', () => {
    expect(estimateMonthsPaid({ periodType: 'TRIAL', originalPurchaseMs: T0, latestPurchaseMs: T0 })).toBe(0);
    expect(estimateMonthsPaid({ periodType: 'NORMAL', originalPurchaseMs: T0, latestPurchaseMs: T0 })).toBe(1);
    // A trial week, then the first paid month.
    expect(estimateMonthsPaid({ periodType: 'NORMAL', originalPurchaseMs: T0, latestPurchaseMs: T0 + 7 * DAY })).toBe(1);
    // A 28-day February still counts as a month.
    expect(estimateMonthsPaid({ periodType: 'NORMAL', originalPurchaseMs: T0, latestPurchaseMs: T0 + 28 * DAY })).toBe(2);
    expect(estimateMonthsPaid({ periodType: 'NORMAL', originalPurchaseMs: T0, latestPurchaseMs: T0 + 5 * 30.44 * DAY })).toBe(6);
    expect(estimateMonthsPaid({ periodType: 'NORMAL', originalPurchaseMs: T0 + DAY, latestPurchaseMs: T0 })).toBe(1);
  });
});

describe('reading RevenueCat events', () => {
  it('keeps what the record needs', () => {
    const e = cleanPlusEvent({
      api_version: '1.0',
      event: {
        id: 'abc',
        type: 'RENEWAL',
        app_user_id: USER.toUpperCase(),
        original_app_user_id: '$RCAnonymousID:123',
        aliases: [USER, OTHER, 'not-a-uuid'],
        product_id: 'net_ai_plus_step_2',
        period_type: 'NORMAL',
        expiration_at_ms: T0 + 30 * DAY,
        event_timestamp_ms: T0,
        store: 'PLAY_STORE',
        environment: 'SANDBOX',
      },
    });
    expect(e).toMatchObject({
      id: 'abc',
      type: 'RENEWAL',
      userIds: [USER, OTHER],
      productId: 'net_ai_plus_step_2',
      expirationAtMs: T0 + 30 * DAY,
      eventMs: T0,
      store: 'PLAY_STORE',
      environment: 'SANDBOX',
    });
  });

  it('turns unknown types into OTHER and rejects anything without an id or type', () => {
    expect(cleanPlusEvent({ event: { id: 'x', type: 'NON_RENEWING_PURCHASE' } })?.type).toBe('OTHER');
    expect(cleanPlusEvent({ event: { type: 'RENEWAL' } })).toBeNull();
    expect(cleanPlusEvent({ event: { id: 'x' } })).toBeNull();
    expect(cleanPlusEvent({ event: 'RENEWAL' })).toBeNull();
    expect(cleanPlusEvent(null)).toBeNull();
    expect(cleanPlusEvent('nope')).toBeNull();
  });

  it('falls back to the purchase time and ignores junk numbers', () => {
    const e = cleanPlusEvent({ event: { id: 'x', type: 'RENEWAL', purchased_at_ms: T0, expiration_at_ms: 'soon' } });
    expect(e?.eventMs).toBe(T0);
    expect(e?.expirationAtMs).toBeNull();
    expect(cleanPlusEvent({ event: { id: 'x', type: 'RENEWAL' } })?.eventMs).toBe(0);
  });

  it('knows which events change a record and which are paid months', () => {
    expect(changesRecord(event('RENEWAL'))).toBe(true);
    expect(changesRecord(event('TEST'))).toBe(false);
    expect(changesRecord(event('TRANSFER'))).toBe(false);
    expect(changesRecord(event('SOMETHING_NEW'))).toBe(false);
    expect(isPaidMonth(event('INITIAL_PURCHASE', { period_type: 'TRIAL' }))).toBe(false);
    expect(isPaidMonth(event('INITIAL_PURCHASE'))).toBe(true);
    expect(isPaidMonth(event('RENEWAL'))).toBe(true);
    expect(isPaidMonth(event('CANCELLATION'))).toBe(false);
  });
});

describe('applying events', () => {
  it('starts a trial without counting a month, then counts the first paid one', () => {
    const trial = run(event('INITIAL_PURCHASE', { period_type: 'TRIAL', expiration_at_ms: T0 + 7 * DAY }));
    expect(trial).toMatchObject({ active: true, step: 1, trial: true, monthsPaid: 0, willRenew: true, expiresAtMs: T0 + 7 * DAY, store: 'APP_STORE' });
    expect(claimableStep(trial, T0)).toBeNull();

    const paid = applyPlusEvent(trial, event('RENEWAL', { expiration_at_ms: T0 + 37 * DAY }));
    expect(paid).toMatchObject({ trial: false, monthsPaid: 1, stepMonths: [1, 0, 0, 0, 0, 0] });
    expect(claimableStep(paid, T0)).toBe(2);
  });

  it('walks the whole ladder: claim, renew at the cheaper step, claim again, then stay at the floor', () => {
    let r = run(event('INITIAL_PURCHASE'));
    for (let step = 2; step <= 6; step += 1) {
      expect(claimableStep(r, T0)).toBe(step);
      r = applyPlusEvent(r, event('PRODUCT_CHANGE', { new_product_id: plusProductId(step as 2) }));
      expect(r.pendingStep).toBe(step);
      expect(claimableStep(r, T0)).toBeNull();
      r = applyPlusEvent(r, event('RENEWAL', { product_id: plusProductId(step as 2) }));
      expect(r).toMatchObject({ step, pendingStep: null, monthsPaid: step });
    }
    r = applyPlusEvent(r, event('RENEWAL', { product_id: plusProductId(6) }));
    expect(r.monthsPaid).toBe(7);
    expect(r.stepMonths).toEqual([1, 1, 1, 1, 1, 2]);
    expect(claimableStep(r, T0)).toBeNull();
    expect(savedSoFar(r.stepMonths, PLUS_LADDER_USD)).toBe(20);
  });

  it('leaves a change to the same plan as nothing pending', () => {
    const r = run(event('INITIAL_PURCHASE'), event('PRODUCT_CHANGE', { new_product_id: plusProductId(1) }));
    expect(r.pendingStep).toBeNull();
  });

  it('lets a renewal that did not take the claimed step be claimed again', () => {
    const r = run(event('INITIAL_PURCHASE'), event('PRODUCT_CHANGE', { new_product_id: plusProductId(2) }), event('RENEWAL'));
    expect(r).toMatchObject({ step: 1, pendingStep: null, monthsPaid: 2 });
    expect(claimableStep(r, T0)).toBe(3);
  });

  it('cancels, uncancels, pauses and holds through a billing issue', () => {
    const start = run(event('INITIAL_PURCHASE', { expiration_at_ms: T0 + 30 * DAY }));
    const cancelled = applyPlusEvent(start, event('CANCELLATION'));
    expect(cancelled).toMatchObject({ active: true, willRenew: false, expiresAtMs: T0 + 30 * DAY });
    expect(applyPlusEvent(cancelled, event('UNCANCELLATION')).willRenew).toBe(true);
    expect(applyPlusEvent(start, event('SUBSCRIPTION_PAUSED')).willRenew).toBe(false);
    const billing = applyPlusEvent(start, event('BILLING_ISSUE', { expiration_at_ms: T0 + 46 * DAY }));
    expect(billing).toMatchObject({ active: true, willRenew: true, expiresAtMs: T0 + 46 * DAY });
  });

  it('ends access at once on a refund', () => {
    const start = run(event('INITIAL_PURCHASE', { expiration_at_ms: T0 + 30 * DAY }));
    const refunded = applyPlusEvent(start, event('CANCELLATION', { expiration_at_ms: T0 + DAY }));
    expect(isPlusActive(refunded, T0 + DAY + PLUS_GRACE_MS + 1)).toBe(false);
  });

  it('keeps paid months after it expires, so coming back starts at the price earned', () => {
    const r = run(event('INITIAL_PURCHASE'), event('RENEWAL'), event('RENEWAL'), event('EXPIRATION'));
    expect(r).toMatchObject({ active: false, willRenew: false, pendingStep: null, trial: false, monthsPaid: 3 });
    expect(startStep(r)).toBe(4);
    const back = applyPlusEvent(r, event('INITIAL_PURCHASE', { product_id: plusProductId(4) }));
    expect(back).toMatchObject({ active: true, step: 4, monthsPaid: 4 });
    expect(claimableStep(back, T0)).toBe(5);
  });

  it('never lets an older event undo a newer status, but still counts its paid month', () => {
    const expired = run(event('INITIAL_PURCHASE'), event('EXPIRATION'));
    const late = cleanPlusEvent({
      event: { id: 'late', type: 'RENEWAL', app_user_id: USER, product_id: plusProductId(1), period_type: 'NORMAL', event_timestamp_ms: T0 - DAY },
    });
    const r = applyPlusEvent(expired, late!);
    expect(r.active).toBe(false);
    expect(r.monthsPaid).toBe(2);
    expect(r.lastEventMs).toBe(expired.lastEventMs);
  });

  it('ignores events that are not about the record', () => {
    const start = run(event('INITIAL_PURCHASE'));
    expect(applyPlusEvent(start, event('TEST'))).toBe(start);
    expect(applyPlusEvent(start, event('SOMETHING_NEW'))).toBe(start);
  });

  it('starts at step 1 when a product id has no step', () => {
    expect(run(event('INITIAL_PURCHASE', { product_id: 'mystery' })).step).toBe(1);
  });
});

describe('a subscription moving to another account', () => {
  it('gives the new account the status and the larger month count', () => {
    const from: PlusRecord = { ...NO_PLUS, active: true, step: 3, willRenew: true, monthsPaid: 2, stepMonths: [1, 1, 0, 0, 0, 0], lastEventMs: 5 };
    const to: PlusRecord = { ...NO_PLUS, monthsPaid: 4, stepMonths: [1, 1, 1, 1, 0, 0], lastEventMs: 9 };
    const moved = transferPlus(from, to);
    expect(moved.to).toMatchObject({ active: true, step: 3, willRenew: true, monthsPaid: 4, lastEventMs: 9 });
    expect(moved.from).toMatchObject({ active: false, willRenew: false, monthsPaid: 2 });
  });

  it('works when either side has no record', () => {
    expect(transferPlus(null, null).to).toMatchObject({ active: false, monthsPaid: 0 });
    const from: PlusRecord = { ...NO_PLUS, active: true, step: 2, monthsPaid: 1, stepMonths: [1, 0, 0, 0, 0, 0] };
    expect(transferPlus(from, null).to).toMatchObject({ active: true, step: 2, monthsPaid: 1 });
  });
});

describe('database rows', () => {
  it('round-trips a record', () => {
    const record: PlusRecord = {
      active: true,
      step: 3,
      pendingStep: 4,
      monthsPaid: 3,
      stepMonths: [1, 1, 1, 0, 0, 0],
      trial: false,
      willRenew: true,
      expiresAtMs: T0,
      store: 'APP_STORE',
      lastEventMs: T0,
    };
    const row = rowFromRecord(USER, record, T0);
    expect(row).toMatchObject({ user_id: USER, step: 3, pending_step: 4, step_months: [1, 1, 1, 0, 0, 0], expires_at: new Date(T0).toISOString() });
    expect(recordFromRow(row)).toEqual(record);
  });

  it('reads nulls and junk safely', () => {
    expect(recordFromRow(null)).toBeNull();
    expect(recordFromRow({ active: 'yes', step: null, pending_step: 9, months_paid: 'x', step_months: null, expires_at: 'never' })).toEqual({
      ...NO_PLUS,
      store: null,
    });
    expect(rowFromRecord(USER, { ...NO_PLUS, store: 'x'.repeat(60) }, T0).store).toHaveLength(40);
  });
});
