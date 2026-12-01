// Stage 5's day orbs: one small orb per day of this week on Home, each filled
// by that day's protein. Tapping one tells the story of the day. Built from
// what Home already has (no request), and only ever says what went well:
// protein, meals, swaps, workouts. Never "under max".

import { addDays, isoWeekday, weekStart } from './days.ts';
import { type MealRecord, mealsOnDay } from './meals.ts';
import type { DayTotals, LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

export interface DayOrb {
  date: LocalDate;
  /** 1 = Monday ... 7 = Sunday. */
  weekday: number;
  /** Protein over the target, 0..1. */
  fill: number;
  hit: boolean;
  logged: boolean;
  isToday: boolean;
  future: boolean;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const hitOn = (d: DayTotals | undefined, targetG: number) => !!d && targetG > 0 && d.proteinG >= targetG;

/** Monday to Sunday of today's week. */
export function weekOrbs(days: readonly DayTotals[], today: LocalDate, proteinTargetG: number): DayOrb[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monday = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const d = byDate.get(date);
    return {
      date,
      weekday: isoWeekday(date),
      fill: proteinTargetG > 0 ? clamp01((d?.proteinG ?? 0) / proteinTargetG) : 0,
      hit: hitOn(d, proteinTargetG),
      logged: (d?.mealCount ?? 0) > 0,
      isToday: date === today,
      future: date > today,
    };
  });
}

export type DayKind = 'hit' | 'logged' | 'empty' | 'future';

export interface DayStory {
  date: LocalDate;
  kind: DayKind;
  proteinG: number;
  targetG: number;
  calories: number;
  swaps: number;
  meals: MealRecord[];
  workouts: WorkoutRecord[];
}

export function dayStory(input: {
  date: LocalDate;
  today: LocalDate;
  days: readonly DayTotals[];
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  timeZone: string;
  proteinTargetG: number;
}): DayStory {
  const totals = input.days.find((d) => d.date === input.date);
  const meals = mealsOnDay(input.meals, input.date, input.timeZone);
  const workouts = [...input.workouts].filter((w) => w.date === input.date).sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  const kind: DayKind =
    input.date > input.today
      ? 'future'
      : hitOn(totals, input.proteinTargetG)
        ? 'hit'
        : (totals?.mealCount ?? 0) > 0
          ? 'logged'
          : 'empty';
  return {
    date: input.date,
    kind,
    proteinG: Math.round(totals?.proteinG ?? 0),
    targetG: input.proteinTargetG,
    calories: Math.round(totals?.calories ?? 0),
    swaps: totals?.swapsMade ?? 0,
    meals,
    workouts,
  };
}
