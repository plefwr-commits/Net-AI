// Stage 56: streak freezes. Who holds how many comes from the days with a meal
// (core/streak.ts); this keeps what this phone has already celebrated for each
// account (core/freezes.ts), so "Freeze earned!" and "Your streak is safe" each
// play once. Read at app start.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cleanFreezeRecord, type FreezeRecord, markEarnedShown, markSavedShown, NO_FREEZE_RECORD } from '@core/freezes.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/freezes/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface FreezeState {
  userId: string | null;
  record: FreezeRecord;
}

export const freezeStore = createStore<FreezeState>({ userId: null, record: NO_FREEZE_RECORD });

function parse(raw: string | null): FreezeRecord {
  if (!raw) return NO_FREEZE_RECORD;
  try {
    return cleanFreezeRecord(JSON.parse(raw));
  } catch {
    return NO_FREEZE_RECORD;
  }
}

let loading: Promise<void> | null = null;

export function loadFreezes(): Promise<void> {
  const userId = currentUserId();
  if (!userId || freezeStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    if (freezeStore.get().userId !== userId) freezeStore.set({ userId, record: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(record: FreezeRecord): void {
  const userId = currentUserId();
  freezeStore.set({ userId, record });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
}

/** What this phone has celebrated for whoever is signed in; null until it's read. */
export function useFreezeRecord(): FreezeRecord | null {
  const state = useStore(freezeStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadFreezes();
  }, [userId]);
  return userId !== null && state.userId === userId ? state.record : null;
}

function current(): FreezeRecord | null {
  const state = freezeStore.get();
  const userId = currentUserId();
  return userId !== null && state.userId === userId ? state.record : null;
}

/** "Freeze earned!" was shown. */
export function earnedShown(day: LocalDate, held: number): void {
  const record = current();
  if (!record || record.earned.includes(day)) return;
  save(markEarnedShown(record, day));
  track('freeze_earned', { held });
}

/** "Your streak is safe" was shown (or closed). */
export function savedShown(day: LocalDate, streak: number, held: number): void {
  const record = current();
  if (!record || record.saved.includes(day)) return;
  save(markSavedShown(record, day));
  track('freeze_saved_shown', { streak: Math.min(streak, 10000), held });
}

export async function clearFreezes(userId: string | null, options: { erase: boolean }): Promise<void> {
  freezeStore.set({ userId: null, record: NO_FREEZE_RECORD });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}

/** Where an account's record is kept, for tests. */
export const freezeKeyFor = (userId: string): string => key(userId);
