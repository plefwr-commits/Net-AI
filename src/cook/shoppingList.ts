// The shopping list (Stage 18), kept on this phone for each user (a list is
// for the shop you're about to do, on the phone in your hand). Ingredients come
// from the cookbook and Chef mode; anything else can be typed in.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';

import { contentLanguage } from '@core/contentLanguage.ts';
import { checkShoppingItems } from '@core/grocery.ts';
import { oneList } from '@core/oneList.ts';
import {
  addShoppingItems,
  clearCheckedItems,
  parseShoppingList,
  removeShoppingItem,
  type ShoppingItem,
  toggleShoppingItem,
} from '@core/shopping.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/shopping/v1';
const key = (userId: string) => `${KEY}/${userId}`;

interface ShoppingState {
  /** Whose list is loaded (null: none yet). */
  userId: string | null;
  items: ShoppingItem[];
}

export const shoppingStore = createStore<ShoppingState>({ userId: null, items: [] });

let loading: Promise<void> | null = null;

/** Loads the signed-in user's list (once; again after a different user signs in). */
export function loadShoppingList(): Promise<void> {
  const userId = currentUserId();
  if (!userId || shoppingStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let items: ShoppingItem[] = [];
    try {
      items = raw ? parseShoppingList(JSON.parse(raw)) : [];
    } catch {
      // a bad list starts over
    }
    // Every change waits for this load first, so nothing is lost by replacing.
    shoppingStore.set({ userId, items });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(items: ShoppingItem[]): void {
  const userId = currentUserId();
  shoppingStore.set({ userId, items });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(items)).catch(() => {});
}

async function update(change: (items: ShoppingItem[]) => ShoppingItem[]): Promise<void> {
  await loadShoppingList();
  save(change(shoppingStore.get().items));
}

/** Adds ingredients (or one typed item) to the list. Resolves to how many were new. */
export async function addToShoppingList(texts: readonly string[], dish: string | null, from: 'chef' | 'cookbook' | 'typed' | 'plan' | 'coach' | 'link' | 'garden' | 'nutrients' | 'value'): Promise<number> {
  await loadShoppingList();
  const { list, added } = addShoppingItems(
    shoppingStore.get().items,
    texts.map((text) => ({ id: randomUUID(), text })),
    dish,
    new Date().toISOString(),
  );
  save(list);
  if (added > 0) track('shopping_added', { from, count: added });
  return added;
}

/**
 * The food for several days as one list: the same thing from every plate adds up
 * to one line, together with what's still to get from the last time. Resolves to
 * how many different things that was.
 */
export async function addOneList(texts: readonly string[], name: string): Promise<number> {
  await loadShoppingList();
  const items = shoppingStore.get().items;
  const language = contentLanguage();
  const had = items.filter((i) => !i.checked && i.dish === name);
  const lines = oneList([...had.map((i) => i.text), ...texts], language);
  const { list } = addShoppingItems(
    items.filter((i) => !had.includes(i)),
    lines.map((text) => ({ id: had.find((i) => i.text === text)?.id ?? randomUUID(), text })),
    name,
    new Date().toISOString(),
  );
  save(list);
  const added = oneList(texts, language).length;
  if (added > 0) track('shopping_added', { from: 'plan', count: added });
  return added;
}

export function toggleShopping(id: string): Promise<void> {
  return update((items) => toggleShoppingItem(items, id));
}

export function removeShopping(id: string): Promise<void> {
  return update((items) => removeShoppingItem(items, id));
}

/** A dish that isn't happening: what it had on the list and isn't in the cart comes off. Resolves to how many. */
export async function dropFromShoppingList(dish: string): Promise<number> {
  await loadShoppingList();
  const items = shoppingStore.get().items;
  const kept = items.filter((i) => i.checked || i.dish !== dish);
  if (kept.length < items.length) save(kept);
  return items.length - kept.length;
}

/** Cart Run (Stage 31): these went in the cart at the store. */
export function checkShopping(ids: readonly string[]): Promise<void> {
  return update((items) => checkShoppingItems(items, ids));
}

export function clearShoppingCart(): Promise<void> {
  return update(clearCheckedItems);
}

/** The signed-in user's list (loads it the first time it's shown). */
export function useShoppingList(): ShoppingItem[] {
  const state = useStore(shoppingStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadShoppingList();
  }, [userId]);
  return state.userId === userId ? state.items : [];
}

/** Forgets the list on this phone: from memory always, from storage when the account is deleted. */
export async function clearShoppingList(userId: string | null, options: { erase: boolean }): Promise<void> {
  shoppingStore.set({ userId: null, items: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
