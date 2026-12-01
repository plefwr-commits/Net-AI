// The "Make Net AI yours" card on Home (Stage 11), for profiles made before
// Stage 11 asked for a name and a focus. Dismissing it is remembered on this
// phone, per user.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/personal-nudge/dismissed/v1';
const key = (userId: string | null) => `${KEY}/${userId ?? 'none'}`;

/** null: not read yet (the card waits, so it never flashes). */
export const nudgeDismissedStore = createStore<boolean | null>(null);

export async function loadNudge(): Promise<void> {
  const raw = await AsyncStorage.getItem(key(currentUserId())).catch(() => null);
  nudgeDismissedStore.set(raw === '1');
}

export async function dismissNudge(): Promise<void> {
  nudgeDismissedStore.set(true);
  await AsyncStorage.setItem(key(currentUserId()), '1').catch(() => {});
}

export function useNudgeDismissed(): boolean | null {
  return useStore(nudgeDismissedStore);
}

export function resetNudgeForTests(): void {
  nudgeDismissedStore.set(null);
}
