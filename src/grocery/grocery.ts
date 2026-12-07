// Cart Run on the phone (Stage 31): the delivery store this user picked, their
// best pace (seconds an item) and how many runs they've done. Kept on this
// phone per user, like the shopping list it works from.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cartRunBest, type GroceryStore, isGroceryStore } from '@core/grocery.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/grocery/v1';

export interface GroceryState {
  userId: string | null;
  store: GroceryStore | null;
  /** Best seconds an item, over runs with enough in the cart. */
  bestPace: number | null;
  runs: number;
}

const EMPTY: GroceryState = { userId: null, store: null, bestPace: null, runs: 0 };
export const groceryStore = createStore<GroceryState>(EMPTY);

function save(state: GroceryState): void {
  groceryStore.set(state);
  if (state.userId) void AsyncStorage.setItem(`${KEY}/${state.userId}`, JSON.stringify({ store: state.store, bestPace: state.bestPace, runs: state.runs })).catch(() => {});
}

export async function loadGrocery(): Promise<void> {
  const userId = currentUserId();
  if (!userId || groceryStore.get().userId === userId) return;
  let next: GroceryState = { ...EMPTY, userId };
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    next = {
      userId,
      store: isGroceryStore(v?.store) ? v.store : null,
      bestPace: typeof v?.bestPace === 'number' && v.bestPace > 0 ? v.bestPace : null,
      runs: typeof v?.runs === 'number' && v.runs >= 0 ? Math.floor(v.runs) : 0,
    };
  } catch {
    // start over
  }
  groceryStore.set(next);
}

/** This user's Cart Run settings; `loaded` is false until this phone's memory is read. */
export function useGrocery(): GroceryState & { loaded: boolean } {
  const state = useStore(groceryStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadGrocery();
  }, [userId]);
  return state.userId === userId ? { ...state, loaded: true } : { ...EMPTY, userId, loaded: false };
}

export async function setGroceryStore(store: GroceryStore): Promise<void> {
  await loadGrocery();
  const state = groceryStore.get();
  if (state.store === store) return;
  save({ ...state, userId: currentUserId(), store });
  track('grocery_store_set', { store });
}

/** Records a finished run. Resolves to whether it set a new best pace. */
export async function finishCartRun(run: { store: GroceryStore; ms: number; got: number; skipped: number }): Promise<{ newBest: boolean; bestPace: number | null }> {
  await loadGrocery();
  const state = groceryStore.get();
  const { best, newBest } = cartRunBest(state.bestPace, run.ms, run.got);
  save({ ...state, userId: currentUserId(), bestPace: best, runs: state.runs + 1 });
  track('cart_run_done', { store: run.store, got: run.got, skipped: run.skipped, seconds: Math.round(run.ms / 1000), new_best: newBest });
  return { newBest, bestPace: best };
}

export async function clearGrocery(userId: string | null, options: { erase: boolean }): Promise<void> {
  groceryStore.set(EMPTY);
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
