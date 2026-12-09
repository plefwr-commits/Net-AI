// Stage 45: numbers off, hunger and fullness, and the safety net's quiet days.
// Kept on this phone for each account (like the morning check-in), so it works
// without a server change and never leaves the phone.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { addDays } from '@core/days.ts';
import { cleanFullnessEntry, type FullnessEntry, withFullness } from '@core/fullness.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/calm/v1';
/** Fullness ratings kept on the phone. */
export const FULLNESS_KEEP_DAYS = 60;
/** "I'm okay" quiets the safety net card for a week. */
export const CARE_QUIET_DAYS = 7;
const key = (userId: string) => `${KEY}/${userId}`;

export interface CalmData {
  numbersOff: boolean;
  /** The safety net card stays quiet through this day. */
  quietUntil: LocalDate | null;
  fullness: FullnessEntry[];
}

export interface CalmState extends CalmData {
  userId: string | null;
}

const EMPTY: CalmData = { numbersOff: false, quietUntil: null, fullness: [] };

export const calmStore = createStore<CalmState>({ userId: null, ...EMPTY });

function parse(raw: string | null): CalmData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      numbersOff: v.numbersOff === true,
      quietUntil: typeof v.quietUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.quietUntil) ? v.quietUntil : null,
      fullness: (Array.isArray(v.fullness) ? v.fullness : []).map(cleanFullnessEntry).filter((e): e is FullnessEntry => e !== null),
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadCalm(): Promise<void> {
  const userId = currentUserId();
  if (!userId || calmStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    calmStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: CalmData): void {
  const userId = currentUserId();
  calmStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

function data(): CalmData {
  const { numbersOff, quietUntil, fullness } = calmStore.get();
  return { numbersOff, quietUntil, fullness };
}

export function useCalm(): CalmData {
  const state = useStore(calmStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadCalm();
  }, [userId]);
  return state.userId === userId ? state : EMPTY;
}

/** Whether numbers are off for whoever is signed in. */
export function useNumbersOff(): boolean {
  return useCalm().numbersOff;
}

export async function setNumbersOff(on: boolean, from: 'settings' | 'care' | 'support'): Promise<void> {
  await loadCalm();
  save({ ...data(), numbersOff: on });
  track('numbers_off_set', { on, from });
}

/** Rates one side of a meal: hunger before, or fullness after. */
export async function rateMeal(mealId: string, date: LocalDate, which: 'before' | 'after', value: number): Promise<void> {
  await loadCalm();
  const now = data();
  save({ ...now, fullness: withFullness(now.fullness, { mealId, date, which, value }, addDays(date, -FULLNESS_KEEP_DAYS)) });
  track('fullness_checked', { which });
}

/** "I'm okay": the safety net card stays quiet for a week (it comes back if things stay light). */
export async function quietCare(today: LocalDate): Promise<void> {
  await loadCalm();
  save({ ...data(), quietUntil: addDays(today, CARE_QUIET_DAYS - 1) });
}

export async function clearCalm(userId: string | null, options: { erase: boolean }): Promise<void> {
  calmStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
