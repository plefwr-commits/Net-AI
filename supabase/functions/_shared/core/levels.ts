// Stage 5's levels. XP comes only from showing up: days logged, meals, protein
// and swaps. Nothing here can reward eating less, and nothing depends on the
// user's targets, so changing the plan never takes XP away. Built from the
// all-time day totals Home already has.
//
// A day is worth: 20 for logging at all, 10 per meal (up to 6), 1 per 5g of
// protein (up to 200g), and 25 per swap. Stage 10 adds 15 per Power Up (logged
// workout, up to 2 a day; moves.ts). Stage 55 adds 50 per finished comeback
// run (comeback.ts). Each level asks for 50 more XP than the one before: 100 to
// reach level 2, 150 more for level 3, and so on.

import { comebackXp } from './comeback.ts';
import { workoutXp } from './moves.ts';
import type { DayTotals, LocalDate } from './types.ts';
import type { WorkoutDay } from './workouts.ts';

export const XP = {
  day: 20,
  meal: 10,
  maxMealsPerDay: 6,
  proteinGPerPoint: 5,
  maxProteinG: 200,
  swap: 25,
} as const;

const FIRST_STEP = 100;
const STEP_GROWTH = 50;

export function dayXp(day: Pick<DayTotals, 'mealCount' | 'proteinG' | 'swapsMade'>): number {
  if (day.mealCount <= 0) return 0;
  return (
    XP.day +
    XP.meal * Math.min(day.mealCount, XP.maxMealsPerDay) +
    Math.floor(Math.min(Math.max(day.proteinG, 0), XP.maxProteinG) / XP.proteinGPerPoint) +
    XP.swap * Math.max(day.swapsMade, 0)
  );
}

export function totalXp(days: readonly Pick<DayTotals, 'mealCount' | 'proteinG' | 'swapsMade'>[]): number {
  return days.reduce((sum, d) => sum + dayXp(d), 0);
}

/**
 * Everything that earns XP: the meal day totals, Power Ups (Stage 10) and
 * finished comeback runs (Stage 55, from the days that carry a date).
 */
export function allXp(input: {
  days: readonly (Pick<DayTotals, 'mealCount' | 'proteinG' | 'swapsMade'> & { date?: LocalDate })[];
  workoutDays?: readonly Pick<WorkoutDay, 'count'>[];
}): number {
  const logged = input.days.flatMap((d) => (d.date !== undefined && d.mealCount > 0 ? [d.date] : []));
  return totalXp(input.days) + workoutXp(input.workoutDays ?? []) + comebackXp(logged);
}

/** XP needed to reach a level from zero (level 1 needs none). */
export function xpToReach(level: number): number {
  const n = Math.max(level, 1) - 1;
  return FIRST_STEP * n + (STEP_GROWTH * n * (n - 1)) / 2;
}

export interface LevelProgress {
  level: number;
  xp: number;
  /** XP earned inside this level, and what the next level asks for. */
  intoLevel: number;
  forNext: number;
  /** 0..1 toward the next level. */
  progress: number;
}

export function levelFor(xp: number): LevelProgress {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpToReach(level + 1) <= total) level += 1;
  const start = xpToReach(level);
  const forNext = xpToReach(level + 1) - start;
  const intoLevel = total - start;
  return { level, xp: total, intoLevel, forNext, progress: intoLevel / forNext };
}
