// Stage 49: the pack prices someone set on the protein shelf, kept on this
// phone for each account. They change every "per 20 g protein" number in the
// app (the shelf, Meal ideas, Cook this, Cart Run). Never sent anywhere, not
// even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cleanOverrides, type PriceOverrides, type ShelfKey } from '@core/proteinValue.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/prices/v1';
const key = (userId: string) => `${KEY}/${userId}`;

const EMPTY: PriceOverrides = {};

export const pricesStore = createStore<{ userId: string | null; prices: PriceOverrides }>({ userId: null, prices: EMPTY });

function parse(raw: string | null): PriceOverrides {
  if (!raw) return EMPTY;
  try {
    return cleanOverrides(JSON.parse(raw));
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadPrices(): Promise<void> {
  const userId = currentUserId();
  if (!userId || pricesStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    pricesStore.set({ userId, prices: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(prices: PriceOverrides): void {
  const userId = currentUserId();
  pricesStore.set({ userId, prices });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(prices)).catch(() => {});
}

/** The prices they set (empty until loaded). */
export function usePrices(): PriceOverrides {
  const state = useStore(pricesStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadPrices();
  }, [userId]);
  return state.userId === userId && userId !== null ? state.prices : EMPTY;
}

/** Sets what they pay for a food's pack; null puts the typical price back. */
export async function setPackPrice(food: ShelfKey, usd: number | null): Promise<void> {
  await loadPrices();
  const next: Partial<Record<ShelfKey, number>> = { ...pricesStore.get().prices };
  if (usd === null) delete next[food];
  else next[food] = usd;
  save(cleanOverrides(next));
}

export async function clearPrices(userId: string | null, options: { erase: boolean }): Promise<void> {
  pricesStore.set({ userId: null, prices: EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
