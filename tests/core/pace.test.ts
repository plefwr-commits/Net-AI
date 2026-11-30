import { arrivalWindow, monthPart } from '@core/arrival.ts';
import { computeTargets } from '@core/nutrition.ts';
import { maxDailyDeficitKcal, paceAdjustmentKcal, paceApplies } from '@core/pace.ts';
import { paceOptions, pacesFlattened } from '@core/paceDial.ts';
import { reconcilePlan, targetInRange, targetRangeInUnits, targetRangeKg, targetReached } from '@core/targetWeight.ts';
import type { BodyProfile } from '@core/types.ts';

const TODAY = '2026-11-30';
// Female, 30, 165 cm, 70 kg: Maintain = (10*70 + 6.25*165 - 5*30 - 161) * 1.4 = 1,988.35.
const her: BodyProfile = { goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false };
const caloriesAt = (p: BodyProfile) => paceOptions(p, TODAY).map((o) => o.calories);

describe('pace', () => {
  it('sets every pace from Maintain for Lose and for Gain', () => {
    expect(caloriesAt(her)).toEqual([1740, 1590, 1390]); // -250, -400, -600
    expect(caloriesAt({ ...her, goal: 'gain' })).toEqual([2190, 2290, 2440]); // +200, +300, +450
  });

  it('keeps Steady equal to the Stage 1 number, so nobody moves until they choose', () => {
    expect(computeTargets(her, TODAY).calories).toBe(1590);
    expect(computeTargets({ ...her, pace: 'steady' }, TODAY).calories).toBe(1590);
  });

  it('never plans more than 1% of body weight a week (7,700 kcal per kg)', () => {
    expect(maxDailyDeficitKcal(54)).toBeCloseTo(594);
    expect(paceAdjustmentKcal('lose', 'fast', 54)).toBeCloseTo(-594);
    expect(paceAdjustmentKcal('lose', 'steady', 54)).toBe(-400);
    // Male, 25, 180 cm, 54 kg: Maintain 2,163. Fast is capped at -594 (1,570), not -600 (1,560).
    const him: BodyProfile = { ...her, sex: 'male', birthDate: '2001-01-10', heightCm: 180, weightKg: 54, pace: 'fast' };
    expect(computeTargets(him, TODAY).calories).toBe(1570);
  });

  it('lets the safe floor win, and says so when paces land on the same number', () => {
    // Female, 150 cm, 45 kg: Maintain 1,507. Steady and Fast both stop at the 1,200 floor.
    const small: BodyProfile = { ...her, heightCm: 150, weightKg: 45 };
    const options = paceOptions(small, TODAY);
    expect(options.map((o) => o.calories)).toEqual([1260, 1200, 1200]);
    expect(pacesFlattened(options)).toBe(true);
    expect(options[1].dailyChangeKcal).toBe(310);
    expect(pacesFlattened(paceOptions(her, TODAY))).toBe(false);
  });

  it('is hidden for Maintain and while pregnant or breastfeeding, whose max stays the Stage 1 number', () => {
    expect(paceApplies({ goal: 'maintain', pregnantOrBreastfeeding: false })).toBe(false);
    expect(paceApplies({ goal: 'gain', pregnantOrBreastfeeding: true })).toBe(false);
    expect(computeTargets({ ...her, goal: 'gain', pregnantOrBreastfeeding: true, pace: 'fast' }, TODAY).calories).toBe(2290);
    expect(computeTargets({ ...her, goal: 'maintain', pace: 'fast' }, TODAY).calories).toBe(1990);
  });
});

describe('target weight', () => {
  it('limits Lose to below today and BMI 18.5 or more, and Gain to above today and BMI 30 or less', () => {
    expect(targetRangeKg('lose', 70, 165)).toEqual({ minKg: 50.4, maxKg: 69.9 });
    expect(targetRangeKg('gain', 70, 165)).toEqual({ minKg: 70.1, maxKg: 81.6 });
    expect(targetInRange('lose', 70, 165, 70)).toBe(false);
    expect(targetInRange('lose', 70, 165, 50.3)).toBe(false);
    expect(targetInRange('lose', 70, 165, 50.4)).toBe(true);
    expect(targetInRange('gain', 70, 165, 81.7)).toBe(false);
    expect(targetInRange('gain', 70, 165, 70)).toBe(false);
    expect(targetRangeKg('maintain', 70, 165)).toBeNull();
  });

  it('gives the limits in the user units, each one converting back inside the range', () => {
    expect(targetRangeInUnits('lose', 70, 165, 'imperial')).toEqual({ min: 112, max: 154 });
    expect(targetRangeInUnits('lose', 70, 165, 'metric')).toEqual({ min: 50.4, max: 69.9 });
    expect(targetRangeInUnits('gain', 70, 165, 'imperial')).toEqual({ min: 155, max: 180 });
  });

  it('offers no target when none fits', () => {
    expect(targetRangeKg('lose', 50, 165)).toBeNull(); // BMI 18.4 already
    expect(targetRangeKg('gain', 82, 165)).toBeNull(); // BMI 30.1 already
  });

  it('is reached at or past the target, in the right direction', () => {
    expect(targetReached('lose', 65, 65)).toBe(true);
    expect(targetReached('lose', 65.1, 65)).toBe(false);
    expect(targetReached('gain', 75, 75)).toBe(true);
    expect(targetReached('gain', 74.9, 75)).toBe(false);
  });
});

describe('saving a plan', () => {
  const plan = { ...her, targetWeightKg: 62, pace: 'fast' as const };

  it('switches to Maintain and clears the target when a new weight reaches it', () => {
    expect(reconcilePlan({ ...plan, weightKg: 61.8 }, plan)).toEqual({
      plan: { ...plan, weightKg: 61.8, goal: 'maintain', targetWeightKg: null, pace: 'steady' },
      change: 'target_reached',
    });
  });

  it('clears the target and goes back to Steady when pregnancy is turned on', () => {
    const next = { ...plan, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
    expect(reconcilePlan(next, plan)).toEqual({ plan: { ...next, targetWeightKg: null, pace: 'steady' }, change: 'target_cleared' });
  });

  it('clears the target when switching between Lose and Gain, or when it stops fitting', () => {
    expect(reconcilePlan({ ...plan, goal: 'gain' }, plan).plan.targetWeightKg).toBeNull();
    expect(reconcilePlan({ ...plan, heightCm: 190 }, plan)).toMatchObject({ change: 'target_cleared' }); // BMI 17.2 at 190 cm
    expect(reconcilePlan({ ...plan, weightKg: 68 }, plan)).toEqual({ plan: { ...plan, weightKg: 68 }, change: null });
  });
});

describe('arrives around', () => {
  it('is a window of a month, never a day', () => {
    // 5 kg at 400 a day: 97 days from Nov 30 is Mar 7.
    expect(arrivalWindow({ weightKg: 70, targetKg: 65, dailyChangeKcal: 400, today: TODAY })).toEqual({
      date: '2027-03-07',
      part: 'early',
      month: 3,
      year: 2027,
    });
    expect([monthPart(1), monthPart(10), monthPart(11), monthPart(20), monthPart(21), monthPart(31)]).toEqual([
      'early', 'early', 'mid', 'mid', 'late', 'late',
    ]);
  });

  it('shows no date when the floor leaves under 100 kcal a day of change', () => {
    expect(arrivalWindow({ weightKg: 70, targetKg: 65, dailyChangeKcal: 99, today: TODAY })).toBeNull();
    expect(arrivalWindow({ weightKg: 70, targetKg: 65, dailyChangeKcal: 100, today: TODAY })).not.toBeNull();
  });
});
