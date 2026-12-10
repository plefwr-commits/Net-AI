// Stage 51: the report's choices, kept on this phone for each account: who
// it's for, how far back, what's in it, the questions for the visit and the
// next visit's day (for a reminder the evening before). Never uploaded.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cleanReportPrefs, EMPTY_REPORT_PREFS, type ReportPrefs } from '@core/careReport.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/report/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const reportPrefsStore = createStore<ReportPrefs & { userId: string | null }>({ userId: null, ...EMPTY_REPORT_PREFS });

let loading: Promise<void> | null = null;

export function loadReportPrefs(): Promise<void> {
  const userId = currentUserId();
  if (!userId || reportPrefsStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let prefs = EMPTY_REPORT_PREFS;
    try {
      prefs = raw ? cleanReportPrefs(JSON.parse(raw)) : EMPTY_REPORT_PREFS;
    } catch {
      // a bad record starts fresh
    }
    // A change made while this was reading wins.
    if (reportPrefsStore.get().userId !== userId) reportPrefsStore.set({ userId, ...prefs });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** The prefs for whoever is signed in (the defaults before they're read). */
export function currentReportPrefs(): ReportPrefs {
  const { userId, ...prefs } = reportPrefsStore.get();
  return userId === currentUserId() ? prefs : EMPTY_REPORT_PREFS;
}

export function useReportPrefs(): ReportPrefs & { loaded: boolean } {
  const state = useStore(reportPrefsStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadReportPrefs();
  }, [userId]);
  const { userId: owner, ...prefs } = state;
  return owner === userId ? { ...prefs, loaded: true } : { ...EMPTY_REPORT_PREFS, loaded: false };
}

export async function setReportPrefs(change: Partial<ReportPrefs>): Promise<void> {
  await loadReportPrefs();
  const userId = currentUserId();
  if (!userId) return;
  const next = cleanReportPrefs({ ...currentReportPrefs(), ...change });
  reportPrefsStore.set({ userId, ...next });
  await AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

export async function clearReportPrefs(userId: string | null, options: { erase: boolean }): Promise<void> {
  reportPrefsStore.set({ userId: null, ...EMPTY_REPORT_PREFS });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
