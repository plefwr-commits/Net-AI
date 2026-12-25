// A drawing's track (art/cookArt.ts) made ready to play: between two points it
// eases in and out instead of moving at one speed. The phone's own animations only
// go in straight lines, so each stretch becomes a few short ones. A track with
// only a start and an end (something that turns round and round) stays as it is.

import type { Track } from './cookArt.ts';

const PIECES = 5;
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

export function eased([at, to]: Track): { inputRange: number[]; outputRange: number[] } {
  if (at.length <= 2) return { inputRange: [...at], outputRange: [...to] };
  const inputRange = [at[0]];
  const outputRange = [to[0]];
  for (let i = 1; i < at.length; i++) {
    const still = to[i] === to[i - 1] || at[i] === at[i - 1];
    const pieces = still ? 1 : PIECES;
    for (let p = 1; p <= pieces; p++) {
      inputRange.push(at[i - 1] + ((at[i] - at[i - 1]) * p) / pieces);
      outputRange.push(to[i - 1] + (to[i] - to[i - 1]) * (still ? 1 : ease(p / pieces)));
    }
  }
  return { inputRange, outputRange };
}
