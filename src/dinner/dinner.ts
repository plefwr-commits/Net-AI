// Dinner is handled: who's at the table, what's kept at home, and what was for
// dinner lately. Kept on this phone for each account and never sent anywhere,
// not to Coach and not as an analytics event. Tonight's dish itself lives in
// the week's plan, like any other planned dish.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import {
  cleanDinner,
  cleanTable,
  clashWith,
  type DinnerAsk,
  dinnerNamed,
  type DinnerPick,
  type DinnerRecord,
  EMPTY_DINNER,
  hasAtHome,
  nextDinner,
  platesFor,
  rankDinners,
  spreadOut,
  type Speed,
  type Table,
  type Thing,
  thingKey,
  thingsFor,
  tonightOf,
  withHave,
  withNight,
} from '@core/dinner.ts';
import type { LocalDate } from '@core/types.ts';
import { dishOn, type PlannedDish, type PlanRecipe } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { addToShoppingList, dropFromShoppingList } from '@/cook/shoppingList.ts';
import { cookPlanned, fromRecipe, loadPlan, planDish, planStore, removeDish } from '@/cook/weekPlan.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/dinner/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const dinnerStore = createStore<{ userId: string | null; record: DinnerRecord }>({ userId: null, record: EMPTY_DINNER });

let loading: Promise<void> | null = null;

function parse(raw: string | null): DinnerRecord {
  try {
    return raw ? cleanDinner(JSON.parse(raw)) : EMPTY_DINNER;
  } catch {
    return EMPTY_DINNER;
  }
}

export function loadDinner(): Promise<void> {
  const userId = currentUserId();
  if (!userId || dinnerStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    dinnerStore.set({ userId, record: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's table has been read, so nothing flashes on and off. */
export function useDinner(): { record: DinnerRecord; loaded: boolean } {
  const state = useStore(dinnerStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadDinner();
  }, [userId]);
  return state.userId === userId && userId !== null ? { record: state.record, loaded: true } : { record: EMPTY_DINNER, loaded: false };
}

async function update(change: (record: DinnerRecord) => DinnerRecord): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  if (dinnerStore.get().userId !== userId) await loadDinner();
  const record = change(dinnerStore.get().record);
  dinnerStore.set({ userId, record });
  await AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
}

// ---------- the ingredients, for this table

/** A dish's ingredients for everyone at the table, or null for a dish that isn't one of ours or a table for one. */
export function tableLines(dish: PlannedDish, record: DinnerRecord): string[] | null {
  if (!record.table || dish.slot !== 'dinner') return null;
  const recipe = dinnerNamed(dish.recipe.name);
  return recipe ? thingsFor(recipe, platesFor(record.table)).map((thing) => thing.line) : null;
}

/** What a dinner takes: one of ours sized for the table, or her own recipe the way she wrote it. */
export function thingsOn(dish: PlannedDish, record: DinnerRecord): Thing[] {
  const recipe = dinnerNamed(dish.recipe.name);
  return recipe && record.table ? thingsFor(recipe, platesFor(record.table)) : dish.recipe.ingredients.map((line) => ({ key: thingKey(line), line }));
}

/** The same, without what she has at home already. Null when there's no table, or it isn't dinner. */
export function toBuy(dish: PlannedDish, record: DinnerRecord): string[] | null {
  if (!record.table || dish.slot !== 'dinner') return null;
  return thingsOn(dish, record)
    .filter((thing) => !hasAtHome(record, dish.date, thing.key))
    .map((thing) => thing.line);
}

/** What the week can pick from for dinner: her favorites and our dinners, all fine for everyone at the table. */
export function tableChoices(choices: { favorites: PlanRecipe[]; recipes: PlanRecipe[] }, ask: Omit<DinnerAsk, 'speed'>): { favorites: PlanRecipe[]; recipes: PlanRecipe[] } {
  const fine = (r: PlanRecipe) => {
    const ours = dinnerNamed(r.name);
    return ours === null || clashWith(ours, ask.prefs, ask.table) === null;
  };
  return { favorites: choices.favorites.filter(fine), recipes: spreadOut(rankDinners({ ...ask, speed: 'any' })).map(fromRecipe) };
}

/** Cooks tonight's dish with the amounts for the table, what she has already ticked. The cookbook and her own log keep it as it was written, for one. */
export function cookTonight(today: LocalDate, dish: PlannedDish): void {
  const { record } = dinnerStore.get();
  const have = thingsOn(dish, record).flatMap((thing, i) => (hasAtHome(record, dish.date, thing.key) ? [i] : []));
  cookPlanned(today, dish, { lines: tableLines(dish, record), have });
}

// ---------- deciding

/** Saves the table. Anything already on the shopping list for tonight changes with it. */
export async function saveTable(today: LocalDate, table: Table): Promise<void> {
  const next = cleanTable(table);
  if (!next) return;
  await loadDinner();
  await loadPlan(today);
  const dish = dishOn(planStore.get().dishes, today, 'dinner');
  await update((record) => ({ ...record, table: next }));
  if (!dish || dish.cooked) return;
  const dropped = await dropFromShoppingList(dish.recipe.name);
  const lines = dropped > 0 ? toBuy(dish, dinnerStore.get().record) : null;
  if (lines) await addToShoppingList(lines, dish.recipe.name, 'plan');
}

/**
 * Picks tonight's dinner, or the next one for "Something else", and puts it in
 * the week's plan. What an earlier pick had put on the shopping list comes off.
 */
export async function decideTonight(ask: Omit<DinnerAsk, 'speed'>, speed: Speed): Promise<DinnerPick | null> {
  const { today } = ask;
  await loadDinner();
  await loadPlan(today);
  const dish = dishOn(planStore.get().dishes, today, 'dinner');
  const now = dish ? (dinnerNamed(dish.recipe.name)?.key ?? null) : null;
  const tonight = tonightOf(dinnerStore.get().record, today);
  const seen = now ? [...tonight.seen, now] : tonight.seen;
  const pick = nextDinner(rankDinners({ ...ask, speed }), seen, now);
  if (!pick) {
    await update((record) => ({ ...record, tonight: { ...tonight, speed, off: false } }));
    return null;
  }
  if (dish) await dropFromShoppingList(dish.recipe.name);
  await planDish(today, today, 'dinner', fromRecipe(pick.recipe));
  await update((record) => ({
    ...record,
    nights: withNight(record.nights, { date: today, key: pick.recipe.key }),
    tonight: { ...tonight, speed, off: false, seen: [...new Set([...seen, pick.recipe.key])] },
  }));
  // Once a night, and only that a dinner was planned: nothing about the table.
  if (!dish && tonight.seen.length === 0) track('plan_filled', { slot: 'dinner', count: 1 });
  return pick;
}

/** Nobody's cooking tonight: the dish, its shopping and the asking all go. */
export async function nightOff(today: LocalDate): Promise<void> {
  await loadPlan(today);
  const dish = dishOn(planStore.get().dishes, today, 'dinner');
  if (dish) {
    await dropFromShoppingList(dish.recipe.name);
    await removeDish(today, dish.id);
  }
  await update((record) => ({ ...record, nights: record.nights.filter((n) => n.date !== today), tonight: { ...tonightOf(record, today), off: true } }));
}

/** The tempo, when tonight's dish suits it already. */
export function setSpeed(today: LocalDate, speed: Speed): Promise<void> {
  return update((record) => ({ ...record, tonight: { ...tonightOf(record, today), speed } }));
}

export function setHave(today: LocalDate, thing: string, have: boolean): Promise<void> {
  return update((record) => withHave(record, today, thing, have));
}

/** Everything still to buy, onto the shopping list. Resolves to how many were new. */
export function listTonight(dish: PlannedDish): Promise<number> {
  return addToShoppingList(toBuy(dish, dinnerStore.get().record) ?? dish.recipe.ingredients, dish.recipe.name, 'plan');
}

export async function clearDinner(userId: string | null, options: { erase: boolean }): Promise<void> {
  dinnerStore.set({ userId: null, record: EMPTY_DINNER });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
