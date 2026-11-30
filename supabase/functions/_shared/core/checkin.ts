// Stage 2's morning check-in: a short full-screen moment at the first app open
// between 4am and 11am, once per app day, never on the day Setup finished.
// The first open in that window uses it up, shown or not (a milestone or the
// recap can take the slot). A time zone change can't replay a morning: it only
// comes when the app day is later than the newest one already used.

import { addDays, type LocalDateTime } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';
import { isUnderfueled } from './underfueled.ts';

/** 4am and 11am, in app-day minutes (the app day starts at 2am). */
export const CHECKIN_START_MINUTES = 4 * 60;
export const CHECKIN_END_MINUTES = 11 * 60;

export function checkinDue(input: {
  now: LocalDateTime;
  /** The app day Setup finished, or null if unknown (then no check-in, to be safe). */
  signupDay: LocalDate | null;
  /** App days whose check-in is already used up. */
  usedDays: readonly LocalDate[];
}): boolean {
  const { now, signupDay, usedDays } = input;
  if (now.minutes < CHECKIN_START_MINUTES || now.minutes >= CHECKIN_END_MINUTES) return false;
  if (signupDay === null || signupDay >= now.date) return false;
  const newest = usedDays.reduce<LocalDate | null>((max, d) => (max === null || d > max ? d : max), null);
  return newest === null || now.date > newest;
}

/** The one line about yesterday: the first rule that applies. Never weight, never "under", never what was missed. */
export type YesterdayLine =
  | { kind: 'light' }
  | { kind: 'protein'; grams: number }
  | { kind: 'meals'; meals: number; streak: number }
  | { kind: 'fresh' };

export function yesterdayLine(input: {
  yesterday: DayTotals | undefined;
  proteinTargetG: number;
  floorKcal: number;
  /** Yesterday's under-fueled nudge already showed (it never shows twice). */
  lightAlreadySaid: boolean;
  currentStreak: number;
}): YesterdayLine {
  const y = input.yesterday;
  if (!input.lightAlreadySaid && isUnderfueled(y, input.floorKcal)) return { kind: 'light' };
  if (y && y.mealCount > 0 && y.rewardProteinG >= input.proteinTargetG) return { kind: 'protein', grams: Math.round(y.proteinG) };
  if (y && y.mealCount > 0) return { kind: 'meals', meals: y.mealCount, streak: input.currentStreak };
  return { kind: 'fresh' };
}

export function yesterdayOf(today: LocalDate): LocalDate {
  return addDays(today, -1);
}
