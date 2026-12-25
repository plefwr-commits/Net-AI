// Weekly recap: shown on the first app open between Sunday 6pm and the end of
// Monday (local time). Missed that window, the week is skipped, and so is a week
// with no meals (homeState.ts). It always covers the week that just ended,
// Monday to Sunday, even when viewed Monday.
// It never shows calories, weight or "days under max".

import { addDays, isoWeekday, type LocalDateTime, weekStart } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';

/** Sunday 6pm. */
export const RECAP_OPENS_SUNDAY_MINUTES = 18 * 60;

/** The Monday of the week the recap covers, if `now` is inside a recap window. */
export function recapWeekFor(now: LocalDateTime): LocalDate | null {
  const weekday = isoWeekday(now.date);
  if (weekday === 7 && now.minutes >= RECAP_OPENS_SUNDAY_MINUTES) return weekStart(now.date);
  if (weekday === 1) return addDays(now.date, -7);
  return null;
}

export function recapToShow(now: LocalDateTime, seenWeeks: ReadonlySet<LocalDate>): LocalDate | null {
  const week = recapWeekFor(now);
  return week && !seenWeeks.has(week) ? week : null;
}

export interface WeeklyRecap {
  weekStart: LocalDate;
  weekEnd: LocalDate;
  proteinDaysHit: number;
  mealsLogged: number;
  swapsMade: number;
  currentStreak: number;
}

export function buildRecap(input: {
  weekStart: LocalDate;
  days: readonly DayTotals[];
  proteinTargetG: number;
  currentStreak: number;
}): WeeklyRecap {
  const weekEnd = addDays(input.weekStart, 6);
  let proteinDaysHit = 0;
  let mealsLogged = 0;
  let swapsMade = 0;
  for (const day of input.days) {
    if (day.date < input.weekStart || day.date > weekEnd) continue;
    mealsLogged += day.mealCount;
    swapsMade += day.swapsMade;
    if (input.proteinTargetG > 0 && day.proteinG >= input.proteinTargetG) proteinDaysHit += 1;
  }
  return { weekStart: input.weekStart, weekEnd, proteinDaysHit, mealsLogged, swapsMade, currentStreak: input.currentStreak };
}
