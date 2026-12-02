// Chef mode's settings kept on this phone. (Dishes cooked live in the cookbook,
// Stage 17, so the chef rank follows the user to any phone.)

import AsyncStorage from '@react-native-async-storage/async-storage';

import { createStore, useStore } from '@/state/store.ts';

const HANDS_FREE_KEY = 'net-ai/chef/hands-free/v1';

/** Stage 17: Chef mode reads each step aloud ("Read aloud"). Remembered on this phone. */
export const handsFreeStore = createStore(false);

export function useHandsFree(): boolean {
  return useStore(handsFreeStore);
}

export async function loadHandsFree(): Promise<void> {
  const raw = await AsyncStorage.getItem(HANDS_FREE_KEY).catch(() => null);
  handsFreeStore.set(raw === '1');
}

export async function setHandsFree(on: boolean): Promise<void> {
  handsFreeStore.set(on);
  await AsyncStorage.setItem(HANDS_FREE_KEY, on ? '1' : '0').catch(() => {});
}
