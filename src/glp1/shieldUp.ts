// Stage 46: the shield going up. The first time it's full each day, wherever
// that's seen first (Home's card or the companion), it buzzes and chimes once,
// and both places show the pop and the confetti for a few seconds.

import { useEffect } from 'react';

import type { LocalDate } from '@core/types.ts';

import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { createStore, useStore } from '@/state/store.ts';

import { glp1Store, markShieldUp } from './glp1.ts';

/** How long the shield counts as "just went up" (the confetti and the banner). */
export const SHIELD_FRESH_MS = 8000;

/** The day the shield just went up, for a few seconds (then back to null). */
export const shieldUpStore = createStore<LocalDate | null>(null);

/** Marks and celebrates the shield going up; true while it just did. */
export function useShieldUp(today: LocalDate, full: boolean): boolean {
  const up = useStore(shieldUpStore);
  const loadedFor = useStore(glp1Store).userId;
  useEffect(() => {
    if (!full || !markShieldUp(today)) return;
    shieldUpStore.set(today);
    playHaptic('proteinWin');
    playSound('badge');
    const timer = setTimeout(() => shieldUpStore.set(null), SHIELD_FRESH_MS);
    return () => {
      clearTimeout(timer);
      shieldUpStore.set(null);
    };
  }, [full, today, loadedFor]);
  return up === today;
}

export function resetShieldUpForTests(): void {
  shieldUpStore.set(null);
}
