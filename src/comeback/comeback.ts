// Stage 55: welcome back. Who's away or on a comeback run comes from the days
// with a meal (core/comeback.ts); this keeps what this phone has already shown
// for each account, so the welcome and the finish each play once. Read at app
// start, so a welcome already seen never plays again for a moment.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { type ComebackRecord, type ComebackView, cleanComebackRecord, markCelebrated, markWelcomed, NO_COMEBACK_RECORD } from '@core/comeback.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/comeback/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface ComebackState {
  userId: string | null;
  record: ComebackRecord;
}

export const comebackStore = createStore<ComebackState>({ userId: null, record: NO_COMEBACK_RECORD });

function parse(raw: string | null): ComebackRecord {
  if (!raw) return NO_COMEBACK_RECORD;
  try {
    return cleanComebackRecord(JSON.parse(raw));
  } catch {
    return NO_COMEBACK_RECORD;
  }
}

let loading: Promise<void> | null = null;

export function loadComeback(): Promise<void> {
  const userId = currentUserId();
  if (!userId || comebackStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    if (comebackStore.get().userId !== userId) comebackStore.set({ userId, record: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(record: ComebackRecord): void {
  const userId = currentUserId();
  comebackStore.set({ userId, record });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
}

/** What this phone has shown for whoever is signed in; null until it's read. */
export function useComebackRecord(): ComebackRecord | null {
  const state = useStore(comebackStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadComeback();
  }, [userId]);
  return userId !== null && state.userId === userId ? state.record : null;
}

function current(): ComebackRecord | null {
  const state = comebackStore.get();
  const userId = currentUserId();
  return userId !== null && state.userId === userId ? state.record : null;
}

/** The welcome was shown (or closed). */
export function welcomed(view: ComebackView): void {
  const record = current();
  if (!record || view.state === 'none' || record.welcomed.includes(view.key)) return;
  save(markWelcomed(record, view.key));
  track('comeback_welcomed', { days_away: view.state === 'away' ? Math.min(view.daysAway, 60) : view.run.daysAway, logged: view.state === 'run' });
}

/** The finish was celebrated. */
export function celebrated(view: ComebackView): void {
  const record = current();
  if (!record || view.state !== 'run' || record.celebrated.includes(view.key)) return;
  save(markCelebrated(record, view.key));
  track('comeback_done');
}

export async function clearComeback(userId: string | null, options: { erase: boolean }): Promise<void> {
  comebackStore.set({ userId: null, record: NO_COMEBACK_RECORD });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}

/** Where an account's record is kept, for tests. */
export const comebackKeyFor = (userId: string): string => key(userId);
