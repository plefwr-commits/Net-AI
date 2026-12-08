// Coach nudges (Stage 35): the Settings switch, kept on this phone per user. On
// unless turned off. It changes the words of meal reminders, never how many
// there are, so it only matters while reminders are on.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/reminders/coach-nudges/v1';

export const coachNudgesStore = createStore<{ userId: string | null; on: boolean }>({ userId: null, on: true });

/** The next coach nudge set on this phone (null: none), for Settings to show. Each sync updates it. */
export const nextNudgeStore = createStore<{ at: Date; title: string; body: string } | null>(null);

export function useCoachNudgesOn(): boolean {
  return useStore(coachNudgesStore).on;
}

/** Reads this user's switch (once per user). */
export async function loadCoachNudgePrefs(userId: string | null): Promise<void> {
  if (!userId || coachNudgesStore.get().userId === userId) return;
  const raw = await AsyncStorage.getItem(`${KEY}/${userId}`).catch(() => null);
  coachNudgesStore.set({ userId, on: raw !== '0' });
}

export async function setCoachNudgesOn(userId: string | null, on: boolean): Promise<void> {
  coachNudgesStore.set({ userId, on });
  if (userId) await AsyncStorage.setItem(`${KEY}/${userId}`, on ? '1' : '0').catch(() => {});
}

/** Forgets the switch in memory (sign out), and on the phone when the account is deleted. */
export async function clearCoachNudgePrefs(userId: string | null, options: { erase: boolean }): Promise<void> {
  coachNudgesStore.set({ userId: null, on: true });
  nextNudgeStore.set(null);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
