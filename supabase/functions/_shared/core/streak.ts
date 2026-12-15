// Streak = consecutive days with at least one meal logged. It never depends on
// how much was eaten.
//
// Streak freezes (Stage 56: earned and kept, in place of one free each week):
// - Everyone starts with 1 freeze on their first day with a meal.
// - Every 5 days in a row earns one more (on days 5, 10, 15...), up to 3 held.
//   Freezes are never sold and never run out on their own.
// - A missed day uses a freeze, so the streak survives that day (it adds
//   nothing to the count). Only from a 2-day streak.
// - Two missed days in a row end the streak, freeze or not. A freeze is only
//   used when it saves a streak: if the next day is missed too, it isn't spent.
// - Today is never a missed day: it can still be logged until the day ends.
// Worked out from the logged days alone, so every phone (and the server) agrees.

import { addDays, daysBetween } from './days.ts';
import type { LocalDate } from './types.ts';

export const FREEZE_MIN_STREAK = 2;
export const FREEZE_START = 1;
export const FREEZE_EVERY = 5;
export const FREEZE_MAX = 3;

export interface StreakResult {
  /** The live streak. Counts today only once today has a meal. */
  current: number;
  /** Longest streak ever reached (used by the streak milestones). */
  best: number;
  loggedToday: boolean;
  /** none: never logged. active: current > 0. ended: logged before, streak is 0 now. */
  status: 'none' | 'active' | 'ended';
  /** Every day a freeze was used to save the streak, oldest first. */
  freezesUsedOn: LocalDate[];
  /** Show "Freeze used" on the flame today. */
  freezeUsedYesterday: boolean;
  /** Freezes held now (0 to FREEZE_MAX). */
  freezes: number;
  /** Every day a freeze was earned, oldest first. */
  freezesEarnedOn: LocalDate[];
  /** Days with a meal in a row (today included) until the next freeze; null while all are held. */
  toNextFreeze: number | null;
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
    return {
      current: 0,
      best: 0,
      loggedToday: false,
      status: 'none',
      freezesUsedOn: [],
      freezeUsedYesterday: false,
      freezes: FREEZE_START,
      freezesEarnedOn: [],
      toNextFreeze: FREEZE_EVERY,
    };
  }

  let streak = 0;
  let best = 0;
  let freezes = FREEZE_START;
  const freezesUsedOn: LocalDate[] = [];
  const freezesEarnedOn: LocalDate[] = [];

  const span = daysBetween(first, today);
  for (let i = 0; i <= span; i++) {
    const day = addDays(first, i);
    if (logged.has(day)) {
      streak += 1;
      best = Math.max(best, streak);
      if (streak % FREEZE_EVERY === 0 && freezes < FREEZE_MAX) {
        freezes += 1;
        freezesEarnedOn.push(day);
      }
      continue;
    }
    if (day === today) break; // today is still open
    const next = addDays(day, 1);
    const nextMissed = next !== today && !logged.has(next);
    if (!nextMissed && streak >= FREEZE_MIN_STREAK && freezes > 0) {
      freezes -= 1;
      freezesUsedOn.push(day);
    } else {
      streak = 0;
    }
  }

  const yesterday = addDays(today, -1);
  return {
    current: streak,
    best,
    loggedToday: logged.has(today),
    status: streak > 0 ? 'active' : 'ended',
    freezesUsedOn,
    freezeUsedYesterday: streak > 0 && freezesUsedOn.includes(yesterday),
    freezes,
    freezesEarnedOn,
    toNextFreeze: freezes >= FREEZE_MAX ? null : FREEZE_EVERY - (streak % FREEZE_EVERY),
  };
}
