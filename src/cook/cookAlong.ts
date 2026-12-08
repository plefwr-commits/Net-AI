// Stage 40: what Chef mode is doing right now, for the Lock Screen (a Live
// Activity on iPhone, a notification that stays put on Android). Chef mode
// writes it as the cook goes (a new step, a timer started, paused, given a
// minute, reset or done, the dish plated) and clears it on the way out;
// widget/syncCookAlong.native.ts shows it. Only changes are written: a running
// timer counts down on the Lock Screen by itself.

import { createStore, useStore } from '@/state/store.ts';

export type CookTimer =
  | { status: 'running'; seconds: number; endsAt: number }
  | { status: 'paused'; seconds: number; remaining: number }
  | { status: 'done'; seconds: number };

export interface CookAlongState {
  dish: string;
  proteinG: number;
  /** 0-based. */
  step: number;
  total: number;
  stepText: string;
  /** The step's timer once it has been started (null before, and after a reset). */
  timer: CookTimer | null;
  plated: boolean;
}

export const cookAlongStore = createStore<CookAlongState | null>(null);

/** Whether the phone is showing it right now (Chef mode says so with a pill). */
export const cookAlongLiveStore = createStore(false);

export function useCookAlongLive(): boolean {
  return useStore(cookAlongLiveStore);
}

function same(a: CookAlongState | null, b: CookAlongState | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Writes what Chef mode shows, when it changed. */
export function setCookAlong(next: CookAlongState | null): void {
  if (!same(cookAlongStore.get(), next)) cookAlongStore.set(next);
}

/**
 * The step's timer changed (StepTimer calls this on start, pause, +1 min, reset and done).
 * It only counts for the step being shown, so a step's timer can't land on the next one.
 */
export function setCookTimer(stepText: string, timer: CookTimer | null): void {
  const now = cookAlongStore.get();
  if (now && !now.plated && now.stepText === stepText) setCookAlong({ ...now, timer });
}
