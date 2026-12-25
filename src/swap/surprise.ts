// "Surprise me" on Craving Flip: which craving it lands on, and the hops the
// light takes over the tiles on its way there. The dice come in from outside, so
// a test can throw them.

import type { CravingProgress, LibraryCraving } from '@core/flips.ts';

/** The light only hops over the tiles that are on the screen. */
export const SURPRISE_TILES = 12;
export const SURPRISE_HOPS = 13;

/** A throw: from 0 up to, never at, 1. */
type Roll = () => number;

const one = <T>(from: readonly T[], roll: Roll): T => from[Math.min(from.length - 1, Math.floor(roll() * from.length))];

/**
 * A craving with a flip that suits them, not the one it picked last. Among the
 * first tiles, one they've never flipped, as long as there is one.
 */
export function surprisePick(cravings: readonly LibraryCraving[], progress: ReadonlyMap<string, CravingProgress>, last: string | null, roll: Roll): LibraryCraving | null {
  const suits = cravings.filter((c) => (progress.get(c.key)?.total ?? 0) > 0);
  const others = suits.filter((c) => c.key !== last);
  const from = others.length > 0 ? others : suits;
  if (from.length === 0) return null;
  const unmade = (c: LibraryCraving) => progress.get(c.key)?.made === 0;
  const near = from.filter((c) => cravings.indexOf(c) < SURPRISE_TILES && unmade(c));
  const anywhere = from.filter(unmade);
  return one(near.length > 0 ? near : anywhere.length > 0 ? anywhere : from, roll);
}

/** The tiles the light visits, never the same one twice in a row, ending on `pick`. */
export function surprisePath(cravings: readonly LibraryCraving[], pick: LibraryCraving, roll: Roll): LibraryCraving[] {
  const near = cravings.slice(0, SURPRISE_TILES);
  const path = [pick];
  while (path.length < SURPRISE_HOPS && near.length > 2) {
    const before = path[0];
    path.unshift(one(near.filter((c) => c.key !== before.key && (path.length > 1 || c.key !== pick.key)), roll));
  }
  return path;
}

/** How long the light stays on hop `at`: quick at first, slowing down as it lands. */
export function surpriseBeat(at: number): number {
  const t = at / (SURPRISE_HOPS - 1);
  return Math.round(70 + 210 * t * t * t);
}
