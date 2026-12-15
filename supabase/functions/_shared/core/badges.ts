// Stage 6's badge collection. Each badge has three tiers (bronze, silver, gold
// in spirit; drawn orange, aqua and gold) earned by doing more of something
// worth repeating: logging, protein, swaps, streaks, early starts, (Stage 10)
// Power Ups and (Stage 55) finished comeback runs. Built from the all-time day
// totals Home already has. Nothing counts eating less.
//
// A badge tier, once earned, stays earned (the phone remembers the best tier
// it has shown), so a later change, like a higher protein target, never takes
// one away.

import { comebacksDone } from './comeback.ts';
import type { DayTotals } from './types.ts';

export const BADGE_KEYS = ['logger', 'meals', 'protein', 'peak', 'swapper', 'streak', 'early', 'mover', 'comeback'] as const;
export type BadgeKey = (typeof BADGE_KEYS)[number];

/** What each tier asks for, lowest first. */
export const BADGE_TIERS: Record<BadgeKey, readonly [number, number, number]> = {
  logger: [7, 30, 100], // days logged
  meals: [25, 100, 500], // meals logged
  protein: [5, 25, 100], // days protein reached the target
  peak: [100, 150, 200], // grams of protein on the best day
  swapper: [1, 10, 50], // swaps made
  streak: [7, 30, 100], // best streak, in days
  early: [5, 20, 60], // days with a first log before 9am
  mover: [5, 25, 100], // Power Ups (logged workouts)
  comeback: [1, 3, 6], // finished comeback runs
};

export const EARLY_BEFORE_MINUTES = 9 * 60;

export interface BadgeStats {
  daysLogged: number;
  meals: number;
  proteinDays: number;
  bestProteinDay: number;
  swaps: number;
  bestStreak: number;
  earlyDays: number;
  powerUps: number;
  comebacks: number;
}

export function badgeStats(input: {
  days: readonly DayTotals[];
  proteinTargetG: number;
  swapCount: number;
  bestStreak: number;
  /** All-time Power Ups (Stage 10). */
  powerUps?: number;
}): BadgeStats {
  const logged = input.days.filter((d) => d.mealCount > 0);
  return {
    daysLogged: logged.length,
    meals: logged.reduce((n, d) => n + d.mealCount, 0),
    proteinDays: input.proteinTargetG > 0 ? logged.filter((d) => d.proteinG >= input.proteinTargetG).length : 0,
    bestProteinDay: Math.round(Math.max(0, ...logged.map((d) => d.proteinG))),
    swaps: input.swapCount,
    bestStreak: input.bestStreak,
    earlyDays: logged.filter((d) => d.firstLogMinutes !== null && d.firstLogMinutes < EARLY_BEFORE_MINUTES).length,
    powerUps: input.powerUps ?? 0,
    comebacks: comebacksDone(logged.map((d) => d.date)),
  };
}

const VALUE: Record<BadgeKey, keyof BadgeStats> = {
  logger: 'daysLogged',
  meals: 'meals',
  protein: 'proteinDays',
  peak: 'bestProteinDay',
  swapper: 'swaps',
  streak: 'bestStreak',
  early: 'earlyDays',
  mover: 'powerUps',
  comeback: 'comebacks',
};

export interface Badge {
  key: BadgeKey;
  /** 0 = not yet, 1..3 = the tier earned. */
  tier: number;
  value: number;
  /** What the next tier asks for (null at the top). */
  next: number | null;
  /** 0..1 toward the next tier (1 at the top). */
  progress: number;
}

/** `kept`: the best tier already shown per badge, which never goes down. */
export function badgesFor(stats: BadgeStats, kept: Partial<Record<BadgeKey, number>> = {}): Badge[] {
  return BADGE_KEYS.map((key) => {
    const tiers = BADGE_TIERS[key];
    const value = stats[VALUE[key]];
    const earned = tiers.filter((t) => value >= t).length;
    const tier = Math.max(earned, kept[key] ?? 0);
    const next = tier < tiers.length ? tiers[tier] : null;
    const from = tier === 0 ? 0 : tiers[tier - 1];
    return { key, tier, value, next, progress: next === null ? 1 : Math.min(1, Math.max(0, (value - from) / (next - from))) };
  });
}
