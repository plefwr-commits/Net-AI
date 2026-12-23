// What the day's answer says back. The two times of the month last for days, so
// they take turns with other words for the same thing.

import { dayNumber } from '@core/days.ts';
import type { Need } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';

import { copy } from '@/copy/en-US.ts';

export function answerFor(need: Need, today: LocalDate): { title: string; line: string } {
  const first = copy.feelGood.answers[need];
  if (need !== 'period' && need !== 'before') return first;
  const turns = [first, ...copy.feelGood.monthAnswers[need]];
  return turns[dayNumber(today) % turns.length];
}
