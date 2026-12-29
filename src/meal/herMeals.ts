// Her stage: what she can't face right now, and the plates she picked, had put on
// the shopping list or has looked at. Kept on this phone for each account and
// never sent anywhere, not even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import type { MealKind } from '@core/aiSchemas.ts';
import { addDays } from '@core/days.ts';
import { LEAVE_OUTS, type LeaveOut } from '@core/recipes.ts';
import { PLATES } from '@core/stageMeals.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/her-meals/v1';
const key = (userId: string) => `${KEY}/${userId}`;

type Keys = Partial<Record<MealKind, string>>;

export interface PlateDay {
  date: LocalDate;
  /** Dishes she chose, or has the food for. They stay, whatever the day brings. */
  picked: Keys;
  /** The day as she saw it. It stays that way until how she feels, or what she leaves out, changes. */
  held: Keys;
  heldFor: string;
  /** What "another one" went past already. */
  seen: Partial<Record<MealKind, string[]>>;
  /** Dishes whose food is on the shopping list. */
  shopped: string[];
}

export interface HerMealsData {
  notNow: LeaveOut[];
  days: PlateDay[];
}

export interface HerMealsState extends HerMealsData {
  userId: string | null;
}

const EMPTY: HerMealsData = { notNow: [], days: [] };

export const herMealsStore = createStore<HerMealsState>({ userId: null, ...EMPTY });

export const emptyDay = (date: LocalDate): PlateDay => ({ date, picked: {}, held: {}, heldFor: '', seen: {}, shopped: [] });

const record = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {});

function keysOf(raw: unknown): Keys {
  const v = record(raw);
  return Object.fromEntries(PLATES.flatMap((meal) => (typeof v[meal] === 'string' ? [[meal, v[meal]]] : [])));
}

function dayOf(raw: unknown): PlateDay | null {
  const v = record(raw);
  if (typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return null;
  const seen = record(v.seen);
  const strings = (raw: unknown) => (Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : []);
  return {
    date: v.date,
    picked: keysOf(v.picked),
    held: keysOf(v.held),
    heldFor: typeof v.heldFor === 'string' ? v.heldFor : '',
    seen: Object.fromEntries(PLATES.flatMap((meal) => (Array.isArray(seen[meal]) ? [[meal, strings(seen[meal])]] : []))),
    shopped: strings(v.shopped),
  };
}

function parse(raw: string | null): HerMealsData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      notNow: LEAVE_OUTS.filter((l) => Array.isArray(v.notNow) && v.notNow.includes(l)),
      days: Array.isArray(v.days) ? v.days.map(dayOf).filter((d) => d !== null) : [],
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadHerMeals(): Promise<void> {
  const userId = currentUserId();
  if (!userId || herMealsStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    herMealsStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's choices have been read, so nothing flashes on and off. */
export function useHerMeals(): HerMealsData & { loaded: boolean } {
  const state = useStore(herMealsStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadHerMeals();
  }, [userId]);
  return state.userId === userId && userId !== null ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

async function update(change: (data: HerMealsData) => HerMealsData): Promise<void> {
  await loadHerMeals();
  const userId = currentUserId();
  const { notNow, days } = change(herMealsStore.get());
  herMealsStore.set({ userId, notNow, days });
  if (userId) await AsyncStorage.setItem(key(userId), JSON.stringify({ notNow, days })).catch(() => {});
}

/** Today is at most six days before a day of her week, so changing one never drops the days before it. */
const KEEP_DAYS = 8;

/** Changes one day. Days long gone are let go. */
function changeDay(date: LocalDate, change: (day: PlateDay) => PlateDay): Promise<void> {
  return update((data) => {
    const day = change(data.days.find((d) => d.date === date) ?? emptyDay(date));
    return { ...data, days: [...data.days.filter((d) => d.date !== date && d.date >= addDays(date, -KEEP_DAYS)), day] };
  });
}

export const saveNotNow = (notNow: LeaveOut[]): Promise<void> => update((data) => ({ ...data, notNow }));

/** "Another one": the new dish is her pick, and the rest of the day stays as it is. */
export function swapPlate(date: LocalDate, meal: MealKind, next: string, was: string | null): Promise<void> {
  return changeDay(date, (day) => ({
    ...day,
    picked: { ...day.picked, [meal]: next },
    seen: { ...day.seen, [meal]: [...new Set([...(day.seen[meal] ?? []), ...(was ? [was] : []), next])] },
  }));
}

/** Their food is on the shopping list, so these are the plates now. */
export const pickPlates = (date: LocalDate, plates: Keys, shopped: readonly string[]): Promise<void> => changeDay(date, (day) => ({ ...day, picked: { ...day.picked, ...plates }, shopped: [...new Set([...day.shopped, ...shopped])] }));

/** Her week moved around, so the plates from this day on are put together again. What she picked, or has the food for, stays. */
export const letPlatesGo = (from: LocalDate): Promise<void> => update((data) => ({ ...data, days: data.days.map((d) => (d.date >= from ? { ...d, held: {}, heldFor: '' } : d)) }));

/** The day as she sees it, so a meal she logs doesn't move the others around. */
export const holdPlates = (date: LocalDate, plates: Keys, heldFor: string): Promise<void> => changeDay(date, (day) => ({ ...day, held: plates, heldFor }));

export async function clearHerMeals(userId: string | null, options: { erase: boolean }): Promise<void> {
  herMealsStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
