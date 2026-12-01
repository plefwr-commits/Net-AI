// Stage 7's weekly challenge: one bigger thing to do this week (Monday to
// Sunday), picked by the week so it's the same all week and changes each week.
// Measured from the week's days, meals and workouts on the phone. Like quests,
// every challenge is about logging, protein, swaps or moving; none rewards
// eating less, and it gives no XP (levels stay all-time and stable).

import { addDays, dayNumber, weekStart } from './days.ts';
import { type MealRecord, mealsOnDay } from './meals.ts';
import { evaluateQuests } from './quests.ts';
import type { DayTotals, LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

export const WEEK_CHALLENGES = ['protein_days', 'days_logged', 'swaps', 'quests', 'early', 'workouts'] as const;
export type WeekChallengeKey = (typeof WEEK_CHALLENGES)[number];

export const WEEK_NEEDS: Record<WeekChallengeKey, number> = {
  protein_days: 4,
  days_logged: 6,
  swaps: 3,
  quests: 10,
  early: 4,
  workouts: 3,
};
export const EARLY_BEFORE_MINUTES = 9 * 60;

export interface WeekChallenge {
  key: WeekChallengeKey;
  weekStart: LocalDate;
  current: number;
  need: number;
  progress: number;
  done: boolean;
}

/** This week's challenge, by the week. */
export function challengeFor(monday: LocalDate): WeekChallengeKey {
  const week = Math.floor(dayNumber(monday) / 7);
  return WEEK_CHALLENGES[((week % WEEK_CHALLENGES.length) + WEEK_CHALLENGES.length) % WEEK_CHALLENGES.length];
}

export function evaluateWeekChallenge(input: {
  today: LocalDate;
  days: readonly DayTotals[];
  meals: Iterable<MealRecord>;
  workouts: Iterable<Pick<WorkoutRecord, 'date'>>;
  proteinTargetG: number;
  timeZone: string;
}): WeekChallenge {
  const monday = weekStart(input.today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d <= input.today);
  const inWeek = new Set(dates);
  const week = input.days.filter((d) => inWeek.has(d.date) && d.mealCount > 0);
  const meals = [...input.meals];
  const workouts = [...input.workouts].filter((w) => inWeek.has(w.date));
  const key = challengeFor(monday);

  const measure = (): number => {
    switch (key) {
      case 'protein_days':
        return input.proteinTargetG > 0 ? week.filter((d) => d.proteinG >= input.proteinTargetG).length : 0;
      case 'days_logged':
        return week.length;
      case 'swaps':
        return week.reduce((n, d) => n + d.swapsMade, 0);
      case 'early':
        return week.filter((d) => d.firstLogMinutes !== null && d.firstLogMinutes < EARLY_BEFORE_MINUTES).length;
      case 'workouts':
        return workouts.length;
      case 'quests':
        return dates.reduce(
          (n, date) =>
            n +
            evaluateQuests({
              date,
              meals: mealsOnDay(meals, date, input.timeZone),
              workouts: workouts.filter((w) => w.date === date),
              proteinTargetG: input.proteinTargetG,
              timeZone: input.timeZone,
            }).filter((q) => q.done).length,
          0,
        );
    }
  };

  const current = measure();
  const need = WEEK_NEEDS[key];
  return { key, weekStart: monday, current, need, progress: Math.min(1, current / need), done: current >= need };
}
