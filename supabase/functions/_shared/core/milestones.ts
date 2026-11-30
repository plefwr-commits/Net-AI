// Surprise milestones. Shown once each, never announced in advance, and never
// based on calories. The stats type has no calorie field, on purpose.

import { weekStart } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';

/** In display priority order. The database CHECK constraint lists the same keys. */
export const MILESTONE_KEYS = [
  'first_meal',
  'first_protein_hit',
  'protein_3_in_week',
  'first_swap',
  'swaps_10',
  'meals_50',
  'streak_7',
  'streak_30',
] as const;

export type MilestoneKey = (typeof MILESTONE_KEYS)[number];

export interface MilestoneStats {
  totalMeals: number;
  /** Days where reward protein reached the target. */
  proteinDays: LocalDate[];
  swapCount: number;
  bestStreak: number;
}

/** Highest number of protein days inside any one Monday-to-Sunday week. */
export function maxProteinDaysInOneWeek(proteinDays: Iterable<LocalDate>): number {
  const perWeek = new Map<LocalDate, number>();
  let max = 0;
  for (const day of new Set(proteinDays)) {
    const week = weekStart(day);
    const n = (perWeek.get(week) ?? 0) + 1;
    perWeek.set(week, n);
    max = Math.max(max, n);
  }
  return max;
}

const RULES: Record<MilestoneKey, (s: MilestoneStats) => boolean> = {
  first_meal: (s) => s.totalMeals >= 1,
  first_protein_hit: (s) => s.proteinDays.length >= 1,
  protein_3_in_week: (s) => maxProteinDaysInOneWeek(s.proteinDays) >= 3,
  first_swap: (s) => s.swapCount >= 1,
  swaps_10: (s) => s.swapCount >= 10,
  meals_50: (s) => s.totalMeals >= 50,
  streak_7: (s) => s.bestStreak >= 7,
  streak_30: (s) => s.bestStreak >= 30,
};

export function earnedMilestones(stats: MilestoneStats): MilestoneKey[] {
  return MILESTONE_KEYS.filter((key) => RULES[key](stats));
}

/** The next milestone to show: earned, never shown, first in priority order. */
export function nextMilestone(stats: MilestoneStats, shown: ReadonlySet<MilestoneKey>): MilestoneKey | null {
  return earnedMilestones(stats).find((key) => !shown.has(key)) ?? null;
}

/** Builds the stats from day totals. Calories are read by nothing here. */
export function milestoneStats(input: {
  days: readonly DayTotals[];
  proteinTargetG: number;
  swapCount: number;
  bestStreak: number;
}): MilestoneStats {
  let totalMeals = 0;
  const proteinDays: LocalDate[] = [];
  for (const day of input.days) {
    totalMeals += day.mealCount;
    if (input.proteinTargetG > 0 && day.rewardProteinG >= input.proteinTargetG) proteinDays.push(day.date);
  }
  return { totalMeals, proteinDays, swapCount: input.swapCount, bestStreak: input.bestStreak };
}
