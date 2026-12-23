// Better help 2: her days with hot flashes, night sweats, achy joints and a
// foggy head, and what each day had. Kept on this phone for each account and
// never sent anywhere: not to Coach, and not as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { helpTopicsFor, type HelpTopic } from '@core/feelGood.ts';
import { type ChangeDay, cleanChangeDay, MAX_FLASHES, withChangeDay } from '@core/perimenopause.ts';
import type { LocalDate, Sex } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/perimenopause/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface ChangeState {
  userId: string | null;
  /** Newest first. */
  days: ChangeDay[];
}

export const changeStore = createStore<ChangeState>({ userId: null, days: [] });

function parse(raw: string | null): ChangeDay[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return (Array.isArray(v.days) ? v.days : []).map(cleanChangeDay).filter((d): d is ChangeDay => d !== null);
  } catch {
    return [];
  }
}

let loading: Promise<void> | null = null;

export function loadChanges(): Promise<void> {
  const userId = currentUserId();
  if (!userId || changeStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    changeStore.set({ userId, days: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's days have been read, so nothing flashes on and off. */
export function useChanges(): { days: ChangeDay[]; loaded: boolean } {
  const state = useStore(changeStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadChanges();
  }, [userId]);
  return state.userId === userId && userId !== null ? { days: state.days, loaded: true } : { days: [], loaded: false };
}

/** She asked for this help, and it fits her now. It waits while she's pregnant or breastfeeding. */
export function followsChange(topics: readonly HelpTopic[], who: { sex: Sex; pregnantOrBreastfeeding: boolean }): boolean {
  return topics.includes('perimenopause') && helpTopicsFor(who).includes('perimenopause');
}

/** Changes what a day holds. The rest of that day stays as it was. */
export async function saveChangeDay(date: LocalDate, change: Partial<Omit<ChangeDay, 'date'>>): Promise<void> {
  await loadChanges();
  const userId = currentUserId();
  const days = withChangeDay(changeStore.get().days, date, change);
  changeStore.set({ userId, days });
  if (userId) await AsyncStorage.setItem(key(userId), JSON.stringify({ days })).catch(() => {});
}

/** "I had a hot flash", or one taken back. */
export async function addFlashes(date: LocalDate, by: 1 | -1): Promise<void> {
  await loadChanges();
  const now = changeStore.get().days.find((d) => d.date === date)?.flashes ?? 0;
  await saveChangeDay(date, { flashes: Math.min(Math.max(now + by, 0), MAX_FLASHES) });
}

export async function clearChanges(userId: string | null, options: { erase: boolean }): Promise<void> {
  changeStore.set({ userId: null, days: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
