// Stage 48: the muscle day and the full recharge, each celebrated once a day.
// The first time either happens, wherever it's seen first, the phone buzzes and
// chimes, and the card shows its pop and confetti for a few seconds.

import { useEffect } from 'react';

import type { LocalDate } from '@core/types.ts';

import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { createStore, useStore } from '@/state/store.ts';

import { type Celebration, markCelebrated, recoveryStore } from './recovery.ts';

/** How long a celebration counts as fresh (the confetti and the banner). */
export const CELEBRATE_FRESH_MS = 8000;

/** The day each one was just celebrated, for a few seconds (then back to null). */
export const celebrateStore = createStore<Record<Celebration, LocalDate | null>>({ muscle: null, recharge: null });

/** Celebrates once a day when `achieved` turns true; true while it's fresh. */
export function useCelebrateOnce(kind: Celebration, today: LocalDate, achieved: boolean): boolean {
  const fresh = useStore(celebrateStore, (s) => s[kind]);
  const loadedFor = useStore(recoveryStore, (s) => s.userId);
  useEffect(() => {
    if (!achieved || !markCelebrated(kind, today)) return;
    celebrateStore.set({ ...celebrateStore.get(), [kind]: today });
    playHaptic(kind === 'muscle' ? 'proteinWin' : 'milestone');
    playSound('badge');
    const timer = setTimeout(() => celebrateStore.set({ ...celebrateStore.get(), [kind]: null }), CELEBRATE_FRESH_MS);
    return () => {
      clearTimeout(timer);
      celebrateStore.set({ ...celebrateStore.get(), [kind]: null });
    };
  }, [kind, achieved, today, loadedFor]);
  return fresh === today;
}

export function resetCelebrationsForTests(): void {
  celebrateStore.set({ muscle: null, recharge: null });
}
