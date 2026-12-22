// The plants and fiber of a meal, kept on this phone when the server has no
// place for them yet (a database from before Stage 43 saves the meal without
// them). Put back on the server's meals as they load, so a scan's plants stay in
// the garden. A server that knows them always wins, and each is kept as long as
// the garden looks back.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MealRecord } from '@core/meals.ts';
import { cleanPlantKeys } from '@core/plants.ts';

const KEY = 'net-ai/meal-extras/v1';
const key = (userId: string) => `${KEY}/${userId}`;
/** Four weeks of garden and the days either side of them. */
const KEEP_MS = 35 * 86_400_000;

interface Extra {
  plants: string[] | null;
  fiber: number | null;
  at: string;
}
type Extras = Record<string, Extra>;

async function read(userId: string): Promise<Extras> {
  try {
    const raw: unknown = JSON.parse((await AsyncStorage.getItem(key(userId))) ?? '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw as Record<string, Partial<Extra>>).flatMap(([id, e]) =>
        e && typeof e.at === 'string'
          ? [[id, { plants: Array.isArray(e.plants) ? cleanPlantKeys(e.plants) : null, fiber: typeof e.fiber === 'number' && Number.isFinite(e.fiber) ? e.fiber : null, at: e.at }]]
          : [],
      ),
    );
  } catch {
    return {};
  }
}

// One write at a time: two meals saved together must both be kept.
let writing: Promise<void> = Promise.resolve();

export function keepMealExtras(userId: string, meal: MealRecord): Promise<void> {
  writing = writing.then(async () => {
    const all = await read(userId);
    const oldest = Date.parse(meal.loggedAt) - KEEP_MS;
    const kept = Object.fromEntries(Object.entries(all).filter(([, e]) => Date.parse(e.at) >= oldest));
    kept[meal.id] = { plants: meal.plants ? [...meal.plants] : null, fiber: meal.fiberGPerServing ?? null, at: meal.loggedAt };
    await AsyncStorage.setItem(key(userId), JSON.stringify(kept)).catch(() => {});
  });
  return writing;
}

/** The server's meals, with what this phone knows and the server doesn't. */
export async function withMealExtras(userId: string, meals: MealRecord[]): Promise<MealRecord[]> {
  const extras = await read(userId);
  if (Object.keys(extras).length === 0) return meals;
  return meals.map((meal) => {
    const extra = extras[meal.id];
    return extra ? { ...meal, plants: meal.plants ?? extra.plants, fiberGPerServing: meal.fiberGPerServing ?? extra.fiber } : meal;
  });
}

export async function clearMealExtras(userId: string | null, options: { erase: boolean }): Promise<void> {
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
