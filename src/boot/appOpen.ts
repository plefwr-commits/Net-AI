// App opens: a cold start, or coming back after 5+ minutes in the background.
// Each open gets a new id; full-screen moments allow at most one per open, and
// reminders are rescheduled on every open.

import { AppState, type AppStateStatus } from 'react-native';

import { isNewAppOpen } from '@core/moments.ts';

import { analytics } from '@/analytics/index.ts';
import { createStore, useStore } from '@/state/store.ts';

export interface AppOpenState {
  /** Increases by one on each app open. */
  openId: number;
  /** A full-screen moment has already shown during this open. */
  momentShown: boolean;
  /** pace_card_shown was already sent during this open. */
  paceCardCounted?: boolean;
}

export const appOpenStore = createStore<AppOpenState>({ openId: 1, momentShown: false });

export function useAppOpen(): AppOpenState {
  return useStore(appOpenStore);
}

export function markMomentShown(): void {
  appOpenStore.set((prev) => (prev.momentShown ? prev : { ...prev, momentShown: true }));
}

let backgroundedAt: number | null = null;
let tracking = false;

export function handleAppStateChange(state: AppStateStatus, nowMs: number = Date.now()): void {
  if (state === 'background') {
    backgroundedAt = nowMs;
    void analytics().flush();
    return;
  }
  if (state === 'active' && backgroundedAt !== null) {
    if (isNewAppOpen(backgroundedAt, nowMs)) {
      appOpenStore.set((prev) => ({ openId: prev.openId + 1, momentShown: false }));
    }
    backgroundedAt = null;
  }
}

export function startAppOpenTracking(): void {
  if (tracking) return;
  tracking = true;
  AppState.addEventListener('change', (state) => handleAppStateChange(state));
}
