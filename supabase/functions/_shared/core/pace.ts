// Stage 2's Pace Dial: how far below (Lose) or above (Gain) Maintain the daily
// max or target sits. Steady equals the Stage 1 numbers, so nobody's max moves
// until they choose another pace. The dial is hidden (and pace ignored) for
// Maintain and while pregnant or breastfeeding; under-18 never has a profile.

import type { BodyProfile, Goal, Pace } from './types.ts';

export const PACES: readonly Pace[] = ['relaxed', 'steady', 'fast'];
export const DEFAULT_PACE: Pace = 'steady';

/** Daily calories compared with Maintain. */
export const PACE_ADJUSTMENT_KCAL: Record<'lose' | 'gain', Record<Pace, number>> = {
  lose: { relaxed: -250, steady: -400, fast: -600 },
  gain: { relaxed: 200, steady: 300, fast: 450 },
};

export const KCAL_PER_KG = 7700;
/** Planned loss is never more than 1% of body weight a week. */
export const MAX_WEEKLY_LOSS_FRACTION = 0.01;
/** Under this much planned change a day, no arrival date is shown. */
export const MIN_DAILY_CHANGE_FOR_DATE_KCAL = 100;

/** Whether target weight and pace apply to this profile at all. */
export function paceApplies(profile: Pick<BodyProfile, 'goal' | 'pregnantOrBreastfeeding'>): boolean {
  return (profile.goal === 'lose' || profile.goal === 'gain') && !profile.pregnantOrBreastfeeding;
}

/** The most a day may sit below Maintain for this body weight (the 1% a week cap). */
export function maxDailyDeficitKcal(weightKg: number): number {
  return (MAX_WEEKLY_LOSS_FRACTION * weightKg * KCAL_PER_KG) / 7;
}

/** Calories a day compared with Maintain, before the safe floor. */
export function paceAdjustmentKcal(goal: Goal, pace: Pace, weightKg: number): number {
  if (goal === 'maintain') return 0;
  if (goal === 'gain') return PACE_ADJUSTMENT_KCAL.gain[pace];
  return -Math.min(-PACE_ADJUSTMENT_KCAL.lose[pace], maxDailyDeficitKcal(weightKg));
}
