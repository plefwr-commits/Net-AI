// Craving Flip's built-in flips on the phone (Stage 12): a popular craving
// flips instantly, offline and without using an AI action. The flip is saved
// (through the outbox) only once something is logged from it, just before
// that meal, so Home's swap counter and badges work exactly as for AI flips.

import { randomUUID } from 'expo-crypto';

import type { SwapOption } from '@core/aiSchemas.ts';
import { type LibraryCraving, suitableFlips } from '@core/flips.ts';
import type { LibrarySwap } from '@core/homeSnapshot.ts';
import type { Avoid, Diet, Practice } from '@core/personal.ts';

import { getOutbox } from '@/offline/index.ts';

export interface LibraryFlipResult {
  swap: LibrarySwap;
  /** The options that suit the eating style, by their index in the saved row. */
  shown: number[];
}

/** A new built-in flip of a craving, or null when none of its flips suit the eating style. */
export function libraryFlip(
  craving: LibraryCraving,
  typed: string,
  diet: Diet,
  avoid: readonly Avoid[],
  practices: readonly Practice[] = [],
  expecting = false,
): LibraryFlipResult | null {
  const shown = suitableFlips(craving, diet, avoid, practices, expecting);
  if (shown.length === 0) return null;
  const options: SwapOption[] = craving.flips.map((f) => ({
    name: f.name,
    gain_line: f.gain_line,
    portion: f.portion,
    calories: f.calories,
    protein_g: f.protein_g,
    fiber_g: f.fiber_g,
  }));
  return {
    swap: {
      id: randomUUID(),
      craving: (typed.trim() || craving.label).slice(0, 120),
      original: craving.original,
      options,
      recipes: Object.fromEntries(craving.flips.map((f, i) => [String(i), f.recipe])),
      key: craving.key,
    },
    shown,
  };
}

/** Queues the flip's row once; a meal logged from it right after waits for it. */
export function saveLibraryFlip(swap: LibrarySwap): void {
  const outbox = getOutbox();
  if (!outbox) return;
  if (outbox.ops().some((op) => op.kind === 'swap_insert' && op.swap.id === swap.id)) return;
  outbox.enqueue({ kind: 'swap_insert', swap });
}
