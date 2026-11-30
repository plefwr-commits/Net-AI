// Under-fueled day: at least 2 meals logged AND the total is below the safe
// floor. Days with 0 or 1 meals never count. One gentle inline nudge per such
// day, never praise.

import { addDays, type LocalDateTime } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';

export const UNDERFUELED_MIN_MEALS = 2;
/** 8pm local. */
export const UNDERFUELED_EVENING_MINUTES = 20 * 60;

export function isUnderfueled(day: Pick<DayTotals, 'mealCount' | 'calories'> | undefined, floorKcal: number): boolean {
  return !!day && day.mealCount >= UNDERFUELED_MIN_MEALS && day.calories < floorKcal;
}

export interface UnderfueledNudge {
  /** The under-fueled day the nudge is about (the key it is marked seen under). */
  day: LocalDate;
  /** 'today': seen after 8pm that day. 'yesterday': shown on the next open instead. */
  when: 'today' | 'yesterday';
}

export function underfueledNudge(input: {
  now: LocalDateTime;
  today: DayTotals | undefined;
  yesterday: DayTotals | undefined;
  floorKcal: number;
  /** Days whose nudge has already been shown. */
  seen: ReadonlySet<LocalDate>;
}): UnderfueledNudge | null {
  const { now, floorKcal, seen } = input;
  if (now.minutes >= UNDERFUELED_EVENING_MINUTES && !seen.has(now.date) && isUnderfueled(input.today, floorKcal)) {
    return { day: now.date, when: 'today' };
  }
  const yesterday = addDays(now.date, -1);
  if (!seen.has(yesterday) && isUnderfueled(input.yesterday, floorKcal)) {
    return { day: yesterday, when: 'yesterday' };
  }
  return null;
}
