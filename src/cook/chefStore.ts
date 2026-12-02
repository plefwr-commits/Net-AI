// Dishes cooked in Chef mode (Stage 15): one more each time a cook-along reaches
// "Plated", logged or not. Kept on this phone, per user; it grows the chef rank.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/chef/v1';
const key = () => `${KEY}/${currentUserId() ?? 'none'}`;

/** null until loaded. */
export const dishesCookedStore = createStore<number | null>(null);

export function useDishesCooked(): number | null {
  return useStore(dishesCookedStore);
}

export async function loadDishesCooked(): Promise<void> {
  const raw = await AsyncStorage.getItem(key()).catch(() => null);
  const n = raw === null ? 0 : Number(raw);
  dishesCookedStore.set(Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
}

/** One more dish cooked; returns the new count. */
export async function addDishCooked(): Promise<number> {
  if (dishesCookedStore.get() === null) await loadDishesCooked();
  const next = (dishesCookedStore.get() ?? 0) + 1;
  dishesCookedStore.set(next);
  await AsyncStorage.setItem(key(), String(next)).catch(() => {});
  return next;
}

export function resetDishesCookedForTests(): void {
  dishesCookedStore.set(null);
}
