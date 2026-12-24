// Better help 4: what she adds to the page for her doctor (her own words, the
// questions she tapped, what she took off). Kept on this phone for each account
// and never sent anywhere: not to Coach, and not as an analytics event. The day
// of the visit is kept with the food report's (report/reportPrefs), since it's
// one visit and one reminder.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { feelGoodApplies } from '@core/feelGood.ts';
import type { Sex } from '@core/types.ts';
import { cleanVisitPrefs, EMPTY_VISIT_PREFS, type VisitPrefs } from '@core/visit.ts';

import { currentUserId } from '@/auth/session.ts';
import { feelGoodOn } from '@/feelGood/feelGood.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/visit/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const visitPrefsStore = createStore<VisitPrefs & { userId: string | null }>({ userId: null, ...EMPTY_VISIT_PREFS });

let loading: Promise<void> | null = null;

export function loadVisitPrefs(): Promise<void> {
  const userId = currentUserId();
  if (!userId || visitPrefsStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let prefs = EMPTY_VISIT_PREFS;
    try {
      prefs = raw ? cleanVisitPrefs(JSON.parse(raw)) : EMPTY_VISIT_PREFS;
    } catch {
      // a bad record starts fresh
    }
    visitPrefsStore.set({ userId, ...prefs });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's page has been read, so nothing flashes on and off. */
export function useVisitPrefs(): VisitPrefs & { loaded: boolean } {
  const state = useStore(visitPrefsStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadVisitPrefs();
  }, [userId]);
  const { userId: owner, ...prefs } = state;
  return owner === userId && userId !== null ? { ...prefs, loaded: true } : { ...EMPTY_VISIT_PREFS, loaded: false };
}

/** Saved with every letter, so nothing is lost when she leaves in the middle of a word. */
export async function setVisitPrefs(change: Partial<VisitPrefs>): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  // Already read: the page changes right away, and only the writing waits.
  if (visitPrefsStore.get().userId !== userId) await loadVisitPrefs();
  const { userId: _owner, ...now } = visitPrefsStore.get();
  const next = cleanVisitPrefs({ ...now, ...change });
  visitPrefsStore.set({ userId, ...next });
  await AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

export async function clearVisitPrefs(userId: string | null, options: { erase: boolean }): Promise<void> {
  visitPrefsStore.set({ userId: null, ...EMPTY_VISIT_PREFS });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}

/** Women, anyone who'd rather not say, and anyone who turned on the check-in or cycle mode. */
export function visitApplies(sex: Sex, checkinOn: boolean | null, cycleOn: boolean): boolean {
  return feelGoodApplies(sex) || feelGoodOn(checkinOn, sex) || cycleOn;
}
