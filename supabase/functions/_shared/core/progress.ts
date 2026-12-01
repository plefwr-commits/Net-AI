// Stage 4's progress screen: the last 7 app days and the last 4 weeks, from the
// days Home already has. Only what's worth repeating is shown: days logged,
// protein, swaps and streaks. Never calories, weight or "days under max".

import { addDays, isoWeekday } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';

export const PROGRESS_DAYS = 7;
export const GRID_WEEKS = 4;

export type GridState = 'none' | 'logged' | 'protein';

export interface ProgressDay {
  date: LocalDate;
  /** 1 = Monday ... 7 = Sunday. */
  weekday: number;
  proteinG: number;
  meals: number;
  /** Protein reached the target (the weekly recap's rule). */
  hit: boolean;
}

export interface Progress {
  days: ProgressDay[];
  daysLogged: number;
  proteinDaysHit: number;
  meals: number;
  swaps: number;
  /** The best protein day of the 7, if any day has protein. */
  bestDay: ProgressDay | null;
  /** The last 28 app days, oldest first, in rows of 7 ending today. */
  grid: { date: LocalDate; state: GridState }[];
}

export function buildProgress(input: { days: readonly DayTotals[]; today: LocalDate; proteinTargetG: number }): Progress {
  const byDate = new Map(input.days.map((d) => [d.date, d]));
  const hitOn = (d: DayTotals | undefined) => !!d && input.proteinTargetG > 0 && d.proteinG >= input.proteinTargetG;

  const days: ProgressDay[] = [];
  for (let i = PROGRESS_DAYS - 1; i >= 0; i--) {
    const date = addDays(input.today, -i);
    const d = byDate.get(date);
    days.push({ date, weekday: isoWeekday(date), proteinG: Math.round(d?.proteinG ?? 0), meals: d?.mealCount ?? 0, hit: hitOn(d) });
  }
  const week = days.map((d) => byDate.get(d.date)).filter((d): d is DayTotals => !!d && d.mealCount > 0);

  const grid: Progress['grid'] = [];
  for (let i = GRID_WEEKS * 7 - 1; i >= 0; i--) {
    const date = addDays(input.today, -i);
    const d = byDate.get(date);
    grid.push({ date, state: hitOn(d) ? 'protein' : d && d.mealCount > 0 ? 'logged' : 'none' });
  }

  const best = days.reduce<ProgressDay | null>((top, d) => (d.proteinG > 0 && (!top || d.proteinG > top.proteinG) ? d : top), null);
  return {
    days,
    daysLogged: week.length,
    proteinDaysHit: days.filter((d) => d.hit).length,
    meals: week.reduce((n, d) => n + d.mealCount, 0),
    swaps: week.reduce((n, d) => n + d.swapsMade, 0),
    bestDay: best,
    grid,
  };
}
