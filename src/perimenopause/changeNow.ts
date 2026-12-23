// Better help 2: what her days come to right now. Today, the page, the Health
// tab and Foods for today all read it from here, so they never disagree.

import { toAppDay } from '@core/days.ts';
import type { MealRecord } from '@core/meals.ts';
import { type ChangeDay, hotDays, isHotDay, type Learned, learnFrom, spottedByDay, type Trigger, verdictOf } from '@core/perimenopause.ts';
import type { LocalDate } from '@core/types.ts';

export interface ChangeNow {
  days: readonly ChangeDay[];
  today: ChangeDay | null;
  /** What today's logged meals seem to have, for her to say yes or no to. */
  spotted: Trigger[];
  /** The same for every day the phone has meals for. */
  spottedDays: Readonly<Record<LocalDate, Trigger[]>>;
  learned: Learned;
  /** Days with a hot flash or a night sweat in the last seven. */
  hotDays: number;
  /** Leave spicy dishes out: on a hot day, or when her own days say they go together, but not once they say spicy makes no difference. */
  mildToday: boolean;
  mildPage: boolean;
}

export function changeNow(input: { days: readonly ChangeDay[]; meals: readonly MealRecord[]; timeZone: string; today: LocalDate }): ChangeNow {
  const { days, today, timeZone } = input;
  const spottedDays = spottedByDay(input.meals.map((m) => ({ date: toAppDay(m.loggedAt, timeZone).date, foodName: m.foodName })));
  const learned = learnFrom(days, spottedDays, today);
  const spicy = verdictOf(learned, 'spicy');
  const day = days.find((d) => d.date === today) ?? null;
  return {
    days,
    today: day,
    spotted: spottedDays[today] ?? [],
    spottedDays,
    learned,
    hotDays: hotDays(days, today),
    mildToday: spicy === 'goes' || (isHotDay(day) && spicy !== 'none'),
    mildPage: spicy !== 'none',
  };
}
