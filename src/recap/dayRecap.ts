// The daily recap's numbers (Stage 19), from the same data as Home: a day's
// meals, workouts and quests, scored with core/dayScore.ts. Days back to the
// recent window (about five weeks) can be scored; that's also how far "your
// best day" looks.

import { addDays } from '@core/days.ts';
import { bestScoreBefore, type DayScore, scoreDay } from '@core/dayScore.ts';
import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import { mealsOnDay } from '@core/meals.ts';
import { safeFloorKcal } from '@core/nutrition.ts';
import { evaluateQuests } from '@core/quests.ts';
import type { LocalDate } from '@core/types.ts';

import type { Profile } from '@/profile/profile.ts';

/** How many days back a recap (and "your best day") reaches. */
export const RECAP_DAYS_BACK = 30;

export function scoreOn(date: LocalDate, profile: Profile, merged: MergedHome, state: HomeState, timeZone: string): DayScore {
  const meals = mealsOnDay([...merged.meals.values()], date, timeZone);
  const workouts = [...merged.workouts.values()].filter((w) => w.date === date);
  return scoreDay({
    date,
    meals,
    workouts,
    proteinTargetG: state.targets.proteinG,
    floorKcal: safeFloorKcal(profile.sex),
    quests: evaluateQuests({ date, meals, workouts, proteinTargetG: state.targets.proteinG, timeZone }),
  });
}

/** A day's recap, with the best score of the days before it (for "New best day!"). */
export function recapOn(
  date: LocalDate,
  profile: Profile,
  merged: MergedHome,
  state: HomeState,
  timeZone: string,
): { day: DayScore; bestBefore: number; newBest: boolean } {
  const day = scoreOn(date, profile, merged, state, timeZone);
  const earlier = Array.from({ length: RECAP_DAYS_BACK }, (_, i) => addDays(date, -(i + 1))).map((d) => scoreOn(d, profile, merged, state, timeZone));
  const bestBefore = bestScoreBefore(earlier, date);
  return { day, bestBefore, newBest: day.mealCount > 0 && bestBefore > 0 && day.score > bestBefore };
}
