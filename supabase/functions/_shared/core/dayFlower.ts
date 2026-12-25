// The flower that opens with the day's check-in. It's a different one every day,
// and nobody can tell which until it opens: each week has all seven, in an order
// of its own. It comes from the date alone, so there's nothing to keep, nothing
// to lose, and a day without a check-in is just a day.

import { addDays, dayNumber, isoWeekday, weekStart } from './days.ts';
import type { LocalDate } from './types.ts';

export const DAY_FLOWERS = ['peony', 'daisy', 'sunflower', 'dahlia', 'lotus', 'anemone', 'poppy'] as const;
export type DayFlower = (typeof DAY_FLOWERS)[number];

/** All seven, shuffled the same way every time for the same week. */
function shuffled(monday: LocalDate): DayFlower[] {
  const order = [...DAY_FLOWERS];
  let seed = (Math.floor(dayNumber(monday) / 7) * 2654435761) >>> 0;
  for (let i = order.length - 1; i > 0; i--) {
    seed = (Math.imul(seed ^ (seed >>> 15), 1597334677) + 12345) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function flowerOf(date: LocalDate): DayFlower {
  const monday = weekStart(date);
  const order = shuffled(monday);
  // Never the same one on a Sunday and the Monday after it.
  if (order[0] === shuffled(addDays(monday, -7)).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order[isoWeekday(date) - 1];
}
