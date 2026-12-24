// Plan your week (Stage 22), kept on this phone for each user. Dishes come
// from the cookbook and the built-in recipes; cooking one in Chef mode logs it
// and ticks it off. "Shop for the week" puts every ingredient still to cook on
// the shopping list.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useEffect } from 'react';

import type { CookbookEntry } from '@core/homeSnapshot.ts';
import { type Recipe, type RecipePrefs, recipesFor } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';
import { fillWeek, parsePlan, type PlannedDish, type PlanRecipe, type PlanSlot, planDates, prunePlan, swapDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { startChef } from '@/cook/chefSession.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/plan/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const planStore = createStore<{ userId: string | null; dishes: PlannedDish[] }>({ userId: null, dishes: [] });

let loading: Promise<void> | null = null;

export function loadPlan(today: LocalDate): Promise<void> {
  const userId = currentUserId();
  if (!userId || planStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let dishes: PlannedDish[] = [];
    try {
      dishes = raw ? prunePlan(parsePlan(JSON.parse(raw)), today) : [];
    } catch {
      // a broken plan starts over
    }
    planStore.set({ userId, dishes });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(dishes: PlannedDish[]): void {
  const userId = currentUserId();
  planStore.set({ userId, dishes });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(dishes)).catch(() => {});
}

async function update(today: LocalDate, change: (dishes: PlannedDish[]) => PlannedDish[]): Promise<void> {
  await loadPlan(today);
  save(change(planStore.get().dishes));
}

export function usePlan(today: LocalDate): PlannedDish[] {
  const state = useStore(planStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadPlan(today);
  }, [userId, today]);
  return state.userId === userId ? state.dishes : [];
}

/** A built-in recipe or a cookbook dish, as the plan keeps it. */
export function fromRecipe(r: Recipe): PlanRecipe {
  return { name: r.name, emoji: null, proteinG: r.proteinG, calories: r.calories, minutes: r.minutes, ingredients: r.ingredients, steps: r.steps };
}

export function fromCookbook(e: CookbookEntry): PlanRecipe {
  return { ...e.recipe };
}

/** What can go in a slot: cookbook favorites (most cooked first), then built-in recipes for the meal (lunch and dinner share theirs). */
export function planChoices(slot: PlanSlot, prefs: RecipePrefs, cookbook: readonly CookbookEntry[]): { favorites: PlanRecipe[]; recipes: PlanRecipe[] } {
  const favorites = [...cookbook]
    .filter((e) => e.saved || e.cooks > 0)
    .sort((a, b) => b.cooks - a.cooks)
    .map(fromCookbook);
  const meals = slot === 'breakfast' ? (['breakfast'] as const) : slot === 'lunch' ? (['lunch', 'dinner'] as const) : (['dinner', 'lunch'] as const);
  return { favorites: slot === 'breakfast' ? [] : favorites, recipes: meals.flatMap((m) => recipesFor(m, prefs)).map(fromRecipe) };
}

/** "Fill my week": every empty day for the meal. Resolves to how many were added. */
export async function fillMyWeek(today: LocalDate, slot: PlanSlot, choices: { favorites: PlanRecipe[]; recipes: PlanRecipe[] }): Promise<number> {
  await loadPlan(today);
  const added = fillWeek({ plan: planStore.get().dishes, today, slot, ...choices, newId: randomUUID });
  if (added.length > 0) {
    save([...planStore.get().dishes, ...added]);
    track('plan_filled', { slot, count: added.length });
  }
  return added.length;
}

export function planDish(today: LocalDate, date: LocalDate, slot: PlanSlot, recipe: PlanRecipe): Promise<void> {
  return update(today, (dishes) => [...dishes.filter((d) => !(d.date === date && d.slot === slot)), { id: randomUUID(), date, slot, recipe, cooked: false }]);
}

export function removeDish(today: LocalDate, id: string): Promise<void> {
  return update(today, (dishes) => dishes.filter((d) => d.id !== id));
}

/** "Swap it": the next dish not already in the week. */
export function swapPlanned(today: LocalDate, dish: PlannedDish, candidates: readonly PlanRecipe[]): Promise<void> {
  return update(today, (dishes) => {
    const next = swapDish(dishes, dish, candidates, today);
    return next ? dishes.map((d) => (d.id === dish.id ? { ...d, recipe: next, cooked: false } : d)) : dishes;
  });
}

export function markCooked(today: LocalDate, id: string): Promise<void> {
  return update(today, (dishes) => dishes.map((d) => (d.id === id ? { ...d, cooked: true } : d)));
}

/** True once this account's plan has been read. */
export function usePlanLoaded(): boolean {
  const userId = currentUserId();
  return useStore(planStore).userId === userId && userId !== null;
}

/**
 * Cooks a planned dish in Chef mode; cooking it through logs it and ticks it off.
 * `table`: its ingredients for a whole table, and which of them are at home. What's
 * logged is one serving either way.
 */
export function cookPlanned(today: LocalDate, dish: PlannedDish, table: { lines: readonly string[] | null; have: readonly number[] } = { lines: null, have: [] }): void {
  startChef({
    recipe: table.lines ? { ...dish.recipe, ingredients: table.lines } : dish.recipe,
    keep: dish.recipe,
    have: table.have,
    onMade: () => {
      logMeal({
        foodName: dish.recipe.name,
        portion: copy.cook.portion,
        servings: 1,
        caloriesPerServing: dish.recipe.calories,
        proteinGPerServing: dish.recipe.proteinG,
        isEstimate: true,
        source: 'idea',
        ingredients: dish.recipe.ingredients,
      });
      void markCooked(today, dish.id);
      track('meal_idea_logged', { meal: dish.slot, from: 'plan' });
    },
  });
}

/**
 * "Shop for the week": every ingredient of the dishes still to cook, or what `linesFor`
 * says a dish needs (the amounts for a whole table). Resolves to how many went on the list.
 */
export async function shopForWeek(today: LocalDate, linesFor: (dish: PlannedDish) => readonly string[] | null = () => null): Promise<number> {
  await loadPlan(today);
  const dates = planDates(today);
  let added = 0;
  for (const d of planStore.get().dishes.filter((x) => !x.cooked && dates.includes(x.date))) {
    added += await addToShoppingList(linesFor(d) ?? d.recipe.ingredients, d.recipe.name, 'plan');
  }
  return added;
}

export async function clearPlan(userId: string | null, options: { erase: boolean }): Promise<void> {
  planStore.set({ userId: null, dishes: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
