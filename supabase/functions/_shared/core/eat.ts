// "What should I eat?": which of its pages to open on, and what the answer for
// right now is for. Breakfast and lunch are answered until they've been had.
// Dinner is the Tonight page's, once it knows who's at the table, so until it's
// eaten "Now" is a bite before it. Everything in between is a snack.

import type { MealKind } from './aiSchemas.ts';
import { mealsOnDay } from './meals.ts';
import type { MealRecord } from './meals.ts';
import { slotName } from './mealSlots.ts';
import { toAppDay } from './days.ts';
import type { LocalDate } from './types.ts';

export const EAT_TABS = ['now', 'tonight', 'week', 'out'] as const;
export type EatTab = (typeof EAT_TABS)[number];

export function eatTab(value: unknown): EatTab | null {
  return EAT_TABS.find((tab) => tab === value) ?? null;
}

/** A snack's time of day, or that dinner is still to come. */
export type Bite = 'morning' | 'afternoon' | 'before' | 'evening' | 'late';

export type EatMoment = { meal: Exclude<MealKind, 'snack'>; bite: null } | { meal: 'snack'; bite: Bite };

const NOON = 12 * 60;
const EVENING = 17 * 60;
const LATE = 22 * 60;

/** The meals already had today, by the time they were logged. */
export function mealsHad(meals: Iterable<MealRecord>, today: LocalDate, timeZone: string): ReadonlySet<MealKind> {
  return new Set(mealsOnDay(meals, today, timeZone).map((m) => slotName(toAppDay(m.loggedAt, timeZone).minutes)));
}

/** What the answer for right now is for. `tonight`: dinner is being taken care of on its own page. */
export function eatMoment(input: { minutes: number; had: ReadonlySet<MealKind>; tonight: boolean }): EatMoment {
  const { minutes, had, tonight } = input;
  const slot = slotName(minutes);
  if (slot !== 'snack' && !had.has(slot) && !(slot === 'dinner' && tonight)) return { meal: slot, bite: null };
  if (slot === 'dinner' && tonight && !had.has('dinner')) return { meal: 'snack', bite: 'before' };
  return { meal: 'snack', bite: minutes < NOON ? 'morning' : minutes < EVENING ? 'afternoon' : minutes < LATE ? 'evening' : 'late' };
}

/** The page the button opens on: tonight's dinner while it's time for it, the answer for now the rest of the day. */
export function firstTab(input: { minutes: number; had: ReadonlySet<MealKind>; tonight: boolean }): EatTab {
  return slotName(input.minutes) === 'dinner' && input.tonight && !input.had.has('dinner') ? 'tonight' : 'now';
}

/** The next one after `shown`, around and around. */
export function nextOf(keys: readonly string[], shown: string | null): string | null {
  if (keys.length === 0) return null;
  const at = shown === null ? -1 : keys.indexOf(shown);
  return keys[(at + 1) % keys.length];
}
