// Talk to log (Stage 34): the amount on a food card, said the way a person
// would. "2 large" at 1 1/2 servings reads "3 large", not "1 1/2 x 2 large".

import { singular } from '@core/voiceMeal.ts';

/** Units that stay the same at any amount: weights and spoon sizes. */
const MEASURE_UNITS = new Set(['g', 'mg', 'kg', 'ml', 'l', 'oz', 'lb', 'lbs', 'fl', 'tbsp', 'tsp']);
const WHOLE_NUMBER_UNITS = new Set(['g', 'mg', 'ml']);
/** Size words, so "1 large" becomes "2 large", never "2 larges". */
const SIZE_ONLY = new Set(['large', 'medium', 'small', 'whole', 'big', 'mini', 'regular', 'jumbo', 'half']);

function pluralWord(word: string): string {
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(?:s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

function singularWord(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  return singular(word);
}

/**
 * "2 large" at 1 1/2 servings reads "3 large", and "1 slice" at 2 reads
 * "2 slices", instead of "1 1/2 x 2 large". Null when the portion can't be
 * scaled cleanly; the card then shows "1 1/2 x 2 large".
 */
export function scaledPortion(portion: string, servings: number): { count: number; unit: string } | null {
  const match = /^(\d+(?:\.\d+)?)\s+([a-z][a-z ]*)$/i.exec(portion.trim());
  if (!match || !(servings > 0)) return null;
  const base = Number(match[1]);
  const unit = (match[2] ?? '').trim();
  const words = unit.split(/\s+/);
  const first = (words[0] ?? '').toLowerCase();
  let count = base * servings;
  if (!(base > 0) || !Number.isFinite(count)) return null;
  if (MEASURE_UNITS.has(first)) {
    count = WHOLE_NUMBER_UNITS.has(first) ? Math.round(count) : Math.round(count * 4) / 4;
    return count > 0 ? { count, unit } : null;
  }
  if (Math.abs(count * 4 - Math.round(count * 4)) > 1e-6) return null;
  const wasMany = base > 1;
  const isMany = count > 1;
  if (wasMany === isMany) return { count, unit };
  if (words.length !== 1 || !/^[a-z]+$/.test(unit)) return null;
  if (SIZE_ONLY.has(unit)) return { count, unit };
  return { count, unit: isMany ? pluralWord(unit) : singularWord(unit) };
}
