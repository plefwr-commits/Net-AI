// Stage 6's quests: three small things to do today, one each for logging,
// protein and variety, picked by the date (so everyone's Tuesday is the same
// and a day's quests never change). Worked out from the day's own meals and
// workouts, so they tick off the moment something is logged. Nothing here can
// reward eating less: every quest is about logging, protein or trying things.

import { dayNumber, toAppDay } from './days.ts';
import { type MealRecord, mealProtein } from './meals.ts';
import type { LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

export const LOGGING_QUESTS = ['log_early', 'two_meals', 'three_meals'] as const;
export const PROTEIN_QUESTS = ['protein_target', 'protein_half_by_2', 'protein_30_meal'] as const;
export const VARIETY_QUESTS = ['swap', 'workout', 'idea'] as const;
export type QuestKey = (typeof LOGGING_QUESTS)[number] | (typeof PROTEIN_QUESTS)[number] | (typeof VARIETY_QUESTS)[number];

export const EARLY_LOG_BEFORE_MINUTES = 11 * 60;
export const HALF_PROTEIN_BY_MINUTES = 14 * 60;
export const BIG_PROTEIN_MEAL_G = 30;

export interface Quest {
  key: QuestKey;
  /** What is done so far, and what the quest asks for, in the quest's own unit. */
  current: number;
  need: number;
  progress: number;
  done: boolean;
}

/** Today's three, by the date. */
export function questsFor(date: LocalDate): QuestKey[] {
  const n = Math.abs(dayNumber(date));
  return [LOGGING_QUESTS[n % 3], PROTEIN_QUESTS[(n * 7 + 1) % 3], VARIETY_QUESTS[(n * 5 + 2) % 3]];
}

export function evaluateQuests(input: {
  date: LocalDate;
  /** That day's meals. */
  meals: readonly MealRecord[];
  /** That day's workouts. */
  workouts: readonly Pick<WorkoutRecord, 'date'>[];
  proteinTargetG: number;
  timeZone: string;
}): Quest[] {
  const timed = input.meals.map((m) => ({ meal: m, minutes: toAppDay(m.loggedAt, input.timeZone).minutes }));
  const protein = (list: typeof timed) => Math.round(list.reduce((sum, t) => sum + mealProtein(t.meal), 0));
  const target = Math.max(1, Math.round(input.proteinTargetG));

  const measure = (key: QuestKey): { current: number; need: number } => {
    switch (key) {
      case 'log_early':
        return { current: timed.some((t) => t.minutes < EARLY_LOG_BEFORE_MINUTES) ? 1 : 0, need: 1 };
      case 'two_meals':
        return { current: timed.length, need: 2 };
      case 'three_meals':
        return { current: timed.length, need: 3 };
      case 'protein_target':
        return { current: protein(timed), need: target };
      case 'protein_half_by_2':
        return { current: protein(timed.filter((t) => t.minutes < HALF_PROTEIN_BY_MINUTES)), need: Math.ceil(target / 2) };
      case 'protein_30_meal':
        return { current: Math.round(Math.max(0, ...timed.map((t) => mealProtein(t.meal)))), need: BIG_PROTEIN_MEAL_G };
      case 'swap':
        return { current: timed.filter((t) => t.meal.countsAsSwap).length, need: 1 };
      case 'workout':
        return { current: input.workouts.filter((w) => w.date === input.date).length, need: 1 };
      case 'idea':
        return { current: timed.filter((t) => t.meal.source === 'idea').length, need: 1 };
    }
  };

  return questsFor(input.date).map((key) => {
    const { current, need } = measure(key);
    return { key, current, need, progress: Math.min(1, current / need), done: current >= need };
  });
}

export function allDone(quests: readonly Quest[]): boolean {
  return quests.length > 0 && quests.every((q) => q.done);
}
