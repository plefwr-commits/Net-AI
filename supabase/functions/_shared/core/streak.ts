// Streak = consecutive days with at least one meal logged. It never depends on
// how much was eaten.
//
// Freeze rules:
// - One freeze per week (Monday to Sunday), spent automatically on the first
//   missed day of that week, so the streak survives that day.
// - A second missed day in the same week ends the streak.
// - Two missed days in a row always end the streak, even across a week boundary.
// - Freezes only apply once the streak is at least 2 days.
// - A frozen day keeps the streak alive but does not add 1 to it.
// - Today is never a missed day: it can still be logged until midnight.

import { addDays, daysBetween, weekStart } from './days.ts';
import type { LocalDate } from './types.ts';

export const FREEZE_MIN_STREAK = 2;

export interface StreakResult {
  /** The live streak. Counts today only once today has a meal. */
  current: number;
  /** Longest streak ever reached (used by the streak milestones). */
  best: number;
  loggedToday: boolean;
  /** none: never logged. active: current > 0. ended: logged before, streak is 0 now. */
  status: 'none' | 'active' | 'ended';
  /** Every day a freeze was spent, oldest first. */
  freezesUsedOn: LocalDate[];
  /** Show "Freeze used" on the flame today. */
  freezeUsedYesterday: boolean;
}

export function computeStreak(loggedDates: Iterable<LocalDate>, today: LocalDate): StreakResult {
  const logged = new Set<LocalDate>();
  let first: LocalDate | null = null;
  for (const date of loggedDates) {
    if (date > today) continue; // a later date can appear after travel; ignore it
    logged.add(date);
    if (first === null || date < first) first = date;
  }
  if (first === null) {
    return { current: 0, best: 0, loggedToday: false, status: 'none', freezesUsedOn: [], freezeUsedYesterday: false };
  }

  let streak = 0;
  let best = 0;
  let previousDayMissed = false;
  const freezeWeeks = new Set<LocalDate>();
  const freezesUsedOn: LocalDate[] = [];

  const span = daysBetween(first, today);
  for (let i = 0; i <= span; i++) {
    const day = addDays(first, i);
    if (logged.has(day)) {
      streak += 1;
      best = Math.max(best, streak);
      previousDayMissed = false;
      continue;
    }
    if (day === today) break; // today is still open
    const week = weekStart(day);
    const canFreeze = streak >= FREEZE_MIN_STREAK && !previousDayMissed && !freezeWeeks.has(week);
    if (canFreeze) {
      freezeWeeks.add(week);
      freezesUsedOn.push(day);
    } else {
      streak = 0;
    }
    previousDayMissed = true;
  }

  const yesterday = addDays(today, -1);
  return {
    current: streak,
    best,
    loggedToday: logged.has(today),
    status: streak > 0 ? 'active' : 'ended',
    freezesUsedOn,
    freezeUsedYesterday: streak > 0 && freezesUsedOn.includes(yesterday),
  };
}
