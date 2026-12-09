// Stage 48: what recovery days and the muscle streak keep on this phone for
// each account: the weeks locked in (so the streak outlasts the few weeks of
// meals and workouts the phone holds), and the days the muscle day and the full
// recharge were already celebrated (so each pops once). Never sent anywhere,
// not even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { addDays } from '@core/days.ts';
import { cleanWeeks } from '@core/muscle.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/recovery/v1';
const key = (userId: string) => `${KEY}/${userId}`;
/** Celebrated days kept, enough to never pop twice. */
const CELEBRATED_KEEP_DAYS = 14;

export type Celebration = 'muscle' | 'recharge';

export interface RecoveryData {
  /** Mondays of the weeks with two muscle days or more, newest first. */
  lockedWeeks: LocalDate[];
  /** Days already celebrated, newest first. */
  muscleDays: LocalDate[];
  rechargedDays: LocalDate[];
}

const EMPTY: RecoveryData = { lockedWeeks: [], muscleDays: [], rechargedDays: [] };

export const recoveryStore = createStore<RecoveryData & { userId: string | null }>({ userId: null, ...EMPTY });

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const dates = (v: unknown): LocalDate[] => [...new Set((Array.isArray(v) ? v : []).filter(isDate))].sort((a, b) => b.localeCompare(a)).slice(0, CELEBRATED_KEEP_DAYS);

function parse(raw: string | null): RecoveryData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return { lockedWeeks: cleanWeeks(v.lockedWeeks), muscleDays: dates(v.muscleDays), rechargedDays: dates(v.rechargedDays) };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadRecovery(): Promise<void> {
  const userId = currentUserId();
  if (!userId || recoveryStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    recoveryStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function data(): RecoveryData {
  const { lockedWeeks, muscleDays, rechargedDays } = recoveryStore.get();
  return { lockedWeeks, muscleDays, rechargedDays };
}

function save(next: RecoveryData): void {
  const userId = currentUserId();
  recoveryStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

const ready = () => {
  const state = recoveryStore.get();
  return state.userId !== null && state.userId === currentUserId();
};

export function useRecovery(): RecoveryData & { loaded: boolean } {
  const state = useStore(recoveryStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadRecovery();
  }, [userId]);
  return state.userId === userId && userId !== null ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

/** Keeps any newly locked weeks the phone's meals and workouts show. */
export function keepLockedWeeks(weeks: readonly LocalDate[]): void {
  if (!ready()) return;
  const now = data();
  if (weeks.every((w) => now.lockedWeeks.includes(w))) return;
  save({ ...now, lockedWeeks: cleanWeeks([...weeks, ...now.lockedWeeks]) });
}

/** Marks a celebration for a day; true only the first time (so it pops once). */
export function markCelebrated(kind: Celebration, date: LocalDate): boolean {
  if (!ready()) return false;
  const now = data();
  const field = kind === 'muscle' ? 'muscleDays' : 'rechargedDays';
  if (now[field].includes(date)) return false;
  const keepFrom = addDays(date, -CELEBRATED_KEEP_DAYS);
  save({ ...now, [field]: [date, ...now[field]].filter((d) => d >= keepFrom).sort((a, b) => b.localeCompare(a)) });
  return true;
}

export async function clearRecovery(userId: string | null, options: { erase: boolean }): Promise<void> {
  recoveryStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
