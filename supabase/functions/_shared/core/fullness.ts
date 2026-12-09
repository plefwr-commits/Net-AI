// Stage 45: hunger and fullness. With numbers off, a meal is rated instead of
// counted: how hungry before (1 starving to 5 not hungry at all) and how full
// after (1 still hungry to 5 stuffed). Ratings stay on the phone. Pure.

import type { LocalDate } from './types.ts';

export const FULLNESS_MIN = 1;
export const FULLNESS_MAX = 5;
/** The comfortable middle of the after scale: satisfied. */
export const FULLNESS_SATISFIED = 3;
/** A meal can be rated for this long after it was eaten. */
export const FULLNESS_WINDOW_MINUTES = 3 * 60;

export interface FullnessEntry {
  mealId: string;
  date: LocalDate;
  /** Hunger before eating, or null when not rated. */
  before: number | null;
  /** Fullness after, or null when not rated. */
  after: number | null;
}

const level = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= FULLNESS_MIN && v <= FULLNESS_MAX ? v : null);

/** An entry read back from storage, or null when it isn't one. */
export function cleanFullnessEntry(raw: unknown): FullnessEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.mealId !== 'string' || r.mealId.length === 0 || r.mealId.length > 64) return null;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  const before = level(r.before);
  const after = level(r.after);
  if (before === null && after === null) return null;
  return { mealId: r.mealId, date: r.date, before, after };
}

/** Sets one side of a meal's rating, keeping the other. Newest first, old days dropped. */
export function withFullness(
  entries: readonly FullnessEntry[],
  rating: { mealId: string; date: LocalDate; which: 'before' | 'after'; value: number },
  keepFrom: LocalDate,
): FullnessEntry[] {
  const value = level(rating.value);
  const old = entries.find((e) => e.mealId === rating.mealId);
  const next: FullnessEntry = {
    mealId: rating.mealId,
    date: rating.date,
    before: rating.which === 'before' ? value : (old?.before ?? null),
    after: rating.which === 'after' ? value : (old?.after ?? null),
  };
  return [next, ...entries.filter((e) => e.mealId !== rating.mealId)]
    .filter((e) => e.date >= keepFrom)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** The meal to ask about: today's newest, eaten in the last 3 hours. */
export function fullnessDue<M extends { id: string; date: LocalDate; minutes: number }>(meals: readonly M[], today: LocalDate, nowMinutes: number): M | null {
  const recent = meals
    .filter((m) => m.date === today && m.minutes <= nowMinutes && nowMinutes - m.minutes <= FULLNESS_WINDOW_MINUTES)
    .sort((a, b) => b.minutes - a.minutes);
  return recent[0] ?? null;
}

export interface FullnessWeek {
  /** Meals rated after eating. */
  rated: number;
  /** Of those, how many ended comfortably (satisfied or full, not still hungry or stuffed). */
  comfy: number;
}

/** How the last 7 days of ratings ended up. */
export function fullnessWeek(entries: readonly FullnessEntry[], from: LocalDate, to: LocalDate): FullnessWeek {
  const rated = entries.filter((e) => e.date >= from && e.date <= to && e.after !== null);
  return { rated: rated.length, comfy: rated.filter((e) => e.after === FULLNESS_SATISFIED || e.after === FULLNESS_SATISFIED + 1).length };
}
