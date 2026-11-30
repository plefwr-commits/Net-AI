// The protein win: the biggest celebration in the app, the first time each day
// the user hits their protein target. Once per day only.
//
// Only logging can earn it. It is measured in reward protein (see DayTotals):
// editing a portion up never adds reward protein, so an edit can't trigger it,
// and a deleted meal stops counting.

import type { LocalDate } from './types.ts';

export interface MealProtein {
  proteinG: number;
  proteinGAtLog: number;
}

export function rewardProtein(meal: MealProtein): number {
  return Math.min(meal.proteinG, meal.proteinGAtLog);
}

export function rewardProteinTotal(meals: Iterable<MealProtein>): number {
  let total = 0;
  for (const meal of meals) total += rewardProtein(meal);
  return total;
}

/** True when today's protein win is earned and has not been celebrated yet. */
export function proteinWinPending(input: {
  today: LocalDate;
  todayRewardProteinG: number;
  targetG: number;
  celebratedDays: ReadonlySet<LocalDate>;
}): boolean {
  return !input.celebratedDays.has(input.today) && input.targetG > 0 && input.todayRewardProteinG >= input.targetG;
}
