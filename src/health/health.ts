// Steps and sleep from Apple Health or Health Connect (Stage 26), kept on this
// phone for each user: whether they connected, and today's steps and last
// night's sleep as last read. Reading happens when Home or the check-in opens,
// when the app comes back, and every minute while one is on screen. Nothing
// leaves the phone.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { addDays } from '@core/days.ts';
import { asleepMinutes, usableNight } from '@core/healthSync.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

import type { HealthKind } from './healthTypes.ts';
import { healthSource } from './healthSource';

const KEY = 'net-ai/health/v1';
const key = (userId: string) => `${KEY}/${userId}`;
const REFRESH_MS = 60_000;
const MIN_GAP_MS = 20_000;

export interface HealthState {
  userId: string | null;
  /** Whether this phone has Apple Health or Health Connect (null until checked). */
  available: boolean | null;
  connected: boolean;
  steps: { date: LocalDate; count: number } | null;
  sleep: { date: LocalDate; minutes: number } | null;
  syncedAt: number | null;
}

const EMPTY: HealthState = { userId: null, available: null, connected: false, steps: null, sleep: null, syncedAt: null };
export const healthStore = createStore<HealthState>(EMPTY);

export const healthKind = (): HealthKind | null => healthSource.kind;

const atLocal = (date: LocalDate, hour: number) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, hour, 0, 0, 0);
};

/** Today's steps: from midnight (as the Health app counts them) to now. */
export function stepsWindow(date: LocalDate, now: Date): { start: Date; end: Date } {
  return { start: atLocal(date, 0), end: now };
}

/** Last night: from 6pm the evening before to now (or 3pm, for a late check-in). */
export function sleepWindow(date: LocalDate, now: Date): { start: Date; end: Date } {
  const cap = atLocal(date, 15);
  return { start: atLocal(addDays(date, -1), 18), end: now < cap ? now : cap };
}

let loading: Promise<void> | null = null;

export function loadHealth(): Promise<void> {
  const userId = currentUserId();
  if (!userId || healthStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const [raw, available] = await Promise.all([AsyncStorage.getItem(key(userId)).catch(() => null), healthSource.available().catch(() => false)]);
    let connected = false;
    try {
      connected = raw ? (JSON.parse(raw) as { connected?: unknown }).connected === true : false;
    } catch {
      // start over
    }
    healthStore.set({ ...EMPTY, userId, available, connected: connected && available });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function persist(connected: boolean): void {
  const userId = currentUserId();
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify({ connected })).catch(() => {});
}

/** Reads today's steps and last night's sleep (skipped if read moments ago, unless forced). */
export async function refreshHealth(date: LocalDate, options: { force?: boolean; now?: Date } = {}): Promise<void> {
  await loadHealth();
  const state = healthStore.get();
  if (!state.connected) return;
  const now = options.now ?? new Date();
  const fresh = state.syncedAt !== null && now.getTime() - state.syncedAt < MIN_GAP_MS && state.steps?.date === date;
  if (fresh && !options.force) return;
  const s = stepsWindow(date, now);
  const n = sleepWindow(date, now);
  const [steps, spans] = await Promise.all([healthSource.steps(s.start, s.end).catch(() => null), healthSource.sleep(n.start, n.end).catch(() => null)]);
  const minutes = spans ? asleepMinutes(spans) : null;
  const latest = healthStore.get();
  if (latest.userId !== state.userId) return;
  healthStore.set({
    ...latest,
    steps: steps !== null ? { date, count: steps } : latest.steps?.date === date ? latest.steps : null,
    sleep: usableNight(minutes) ? { date, minutes } : latest.sleep?.date === date ? latest.sleep : null,
    syncedAt: now.getTime(),
  });
}

/** Shows the phone's permission sheet and, when allowed, reads right away. */
export async function connectHealth(date: LocalDate): Promise<boolean> {
  await loadHealth();
  const ok = await healthSource.connect().catch(() => false);
  if (!ok) return false;
  healthStore.set({ ...healthStore.get(), connected: true, available: true });
  persist(true);
  track('health_connected', { source: healthSource.kind ?? 'none' });
  await refreshHealth(date, { force: true });
  return true;
}

/** Stops reading (the phone's own Health settings take the permission back). */
export function disconnectHealth(): void {
  healthStore.set({ ...healthStore.get(), connected: false, steps: null, sleep: null, syncedAt: null });
  persist(false);
}

export function useHealth(): HealthState {
  const state = useStore(healthStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadHealth();
  }, [userId]);
  return state.userId === userId ? state : EMPTY;
}

/** Keeps steps and sleep fresh while a screen is open: now, on coming back, and every minute. */
export function useHealthSync(date: LocalDate): void {
  const connected = useStore(healthStore, (s) => s.connected);
  useEffect(() => {
    if (!connected) return;
    void refreshHealth(date);
    const timer = setInterval(() => void refreshHealth(date), REFRESH_MS);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshHealth(date);
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [connected, date]);
}

/** Today's steps, when connected and read today. */
export function stepsOn(state: HealthState, date: LocalDate): number | null {
  return state.connected && state.steps?.date === date ? state.steps.count : null;
}

/** Last night's minutes asleep, when connected and read for this day. */
export function sleepOn(state: HealthState, date: LocalDate): number | null {
  return state.connected && state.sleep?.date === date ? state.sleep.minutes : null;
}

export async function clearHealth(userId: string | null, options: { erase: boolean }): Promise<void> {
  healthStore.set(EMPTY);
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
