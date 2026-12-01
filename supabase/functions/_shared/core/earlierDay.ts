// Stage 8: adding a forgotten meal to an earlier day, from that day's sheet.
// Only the 6 days before today (today uses the normal +, and nothing goes into
// the future). The meal is saved at a usual time for the meal picked, in that
// day's local time, so it lands on that day and reads like the user's own logs.

import type { MealKind } from './aiSchemas.ts';
import { addDays, daysBetween, localTimeToInstant } from './days.ts';
import type { LocalDate } from './types.ts';

export const EARLIER_DAY_MAX_DAYS_AGO = 6;

/** App-day minutes a forgotten meal is saved at. */
export const EARLIER_MEAL_MINUTES: Record<MealKind, number> = {
  breakfast: 8 * 60,
  lunch: 12 * 60 + 30,
  snack: 15 * 60 + 30,
  dinner: 18 * 60 + 30,
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whether a meal can be added to `day`: one of the 6 days before today. */
export function canLogEarlierDay(day: string | null | undefined, today: LocalDate): day is LocalDate {
  if (!day || !DATE.test(day) || addDays(day, 0) !== day) return false;
  const ago = daysBetween(day, today);
  return Number.isFinite(ago) && ago >= 1 && ago <= EARLIER_DAY_MAX_DAYS_AGO;
}

/** When a forgotten meal is saved, as epoch ms. */
export function earlierMealInstant(day: LocalDate, meal: MealKind, timeZone: string): number {
  return localTimeToInstant(day, EARLIER_MEAL_MINUTES[meal], timeZone).getTime();
}
