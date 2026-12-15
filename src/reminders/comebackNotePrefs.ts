// Come-back notes (Stage 55): the Settings switch, kept on this phone per user.
// On unless turned off. The notes only go while meal reminders are on.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/reminders/comeback-notes/v1';

export const comebackNotesStore = createStore<{ userId: string | null; on: boolean }>({ userId: null, on: true });

export function useComebackNotesOn(): boolean {
  return useStore(comebackNotesStore).on;
}

/** Reads this user's switch (once per user). */
export async function loadComebackNotePrefs(userId: string | null): Promise<void> {
  if (!userId || comebackNotesStore.get().userId === userId) return;
  const raw = await AsyncStorage.getItem(`${KEY}/${userId}`).catch(() => null);
  comebackNotesStore.set({ userId, on: raw !== '0' });
}

export async function setComebackNotesOn(userId: string | null, on: boolean): Promise<void> {
  comebackNotesStore.set({ userId, on });
  if (userId) await AsyncStorage.setItem(`${KEY}/${userId}`, on ? '1' : '0').catch(() => {});
}

/** Forgets the switch in memory (sign out), and on the phone when the account is deleted. */
export async function clearComebackNotePrefs(userId: string | null, options: { erase: boolean }): Promise<void> {
  comebackNotesStore.set({ userId: null, on: true });
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
