// "Arrives around mid-March": when a target weight is reached at the planned
// daily change, as a window of a month (early, mid or late), never a day.
// Under 100 kcal a day of planned change there is no date.

import { MIN_DAILY_CHANGE_FOR_DATE_KCAL, KCAL_PER_KG } from './pace.ts';
import { addDays } from './days.ts';
import type { LocalDate } from './types.ts';

export type MonthPart = 'early' | 'mid' | 'late';

export interface ArrivalWindow {
  /** The estimated day (not shown; the window is). */
  date: LocalDate;
  part: MonthPart;
  /** 1..12 */
  month: number;
  year: number;
}

export function monthPart(dayOfMonth: number): MonthPart {
  return dayOfMonth <= 10 ? 'early' : dayOfMonth <= 20 ? 'mid' : 'late';
}

export function arrivalWindow(input: {
  weightKg: number;
  targetKg: number;
  /** Planned calories a day below (Lose) or above (Gain) Maintain, after the floor. */
  dailyChangeKcal: number;
  today: LocalDate;
}): ArrivalWindow | null {
  const change = Math.abs(input.dailyChangeKcal);
  if (change < MIN_DAILY_CHANGE_FOR_DATE_KCAL) return null;
  const days = Math.ceil((Math.abs(input.weightKg - input.targetKg) * KCAL_PER_KG) / change);
  const date = addDays(input.today, days);
  const [year, month, day] = date.split('-').map(Number);
  return { date, part: monthPart(day), month, year };
}
