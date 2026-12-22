// Logging, editing and deleting meals. All three are optimistic: they change
// what the phone shows at once and save through the outbox in the background.

import { randomUUID } from 'expo-crypto';

import { mealProtein, type MealRecord } from '@core/meals.ts';
import { cleanPlantKeys, clampFiber, plantsAndFiber } from '@core/plants.ts';
import type { LocalDate, MealSource } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox } from '@/offline/index.ts';
import { matchFreshPhoto, removeMealPhotos } from '@/photos/mealPhotos.ts';
import { createStore } from '@/state/store.ts';

export interface NewMeal {
  foodName: string;
  portion: string;
  servings: number;
  caloriesPerServing: number;
  proteinGPerServing: number;
  isEstimate: boolean;
  source: MealSource;
  swapId?: string | null;
  swapOption?: number | null;
  /** Stage 43: a recipe's ingredients, to find the plants a dish's name doesn't say. */
  ingredients?: readonly string[];
  /** Stage 43: plants and fiber per serving from the AI's estimate, when it gave them. */
  plants?: readonly string[] | null;
  fiberGPerServing?: number | null;
  /** Stage 52: a request from Siri or the watch brings its own id, so a repeat delivery finds it already logged. */
  id?: string;
  /** Stage 52: when Siri or the watch was asked (it may reach the app a little later). */
  loggedAtMs?: number;
}

/**
 * Stage 43: what a new meal stores about plants and fiber. Only what the name
 * alone can't tell (the AI's estimate, a recipe's ingredients) is stored; for
 * anything else the phone finds plants in the name whenever it needs them.
 */
export function plantFields(input: Pick<NewMeal, 'foodName' | 'ingredients' | 'plants' | 'fiberGPerServing'>): Pick<MealRecord, 'plants' | 'fiberGPerServing'> {
  const given = input.plants ? cleanPlantKeys(input.plants) : [];
  const hasIngredients = (input.ingredients?.length ?? 0) > 0;
  const hasFiber = typeof input.fiberGPerServing === 'number' && Number.isFinite(input.fiberGPerServing);
  if (given.length === 0 && !hasIngredients && !hasFiber) return { plants: null, fiberGPerServing: null };
  const found = plantsAndFiber(input.foodName, input.ingredients ?? []);
  const plants = given.length > 0 ? given : found.plants;
  return { plants, fiberGPerServing: hasFiber ? clampFiber(input.fiberGPerServing as number) : found.fiberG };
}

/**
 * The last meal logged on this phone: Home plays its ripple, haptic and count-up
 * once per log. `together` lists every meal logged in the same tap (Talk to log),
 * so Home's "+protein" chip counts all of them.
 */
export const lastLogStore = createStore<{ mealId: string; at: number; together?: string[] } | null>(null);

/** A meal just added to an earlier day: Home opens that day's sheet to show it landing. */
export const earlierLogStore = createStore<{ mealId: string; day: LocalDate } | null>(null);

/** Moments to evaluate on Home: set by a log, cleared once Home has evaluated it. */
export const momentTriggerStore = createStore<{ trigger: 'meal_logged'; at: number } | null>(null);

type LogListener = (meal: MealRecord) => void;
const logListeners = new Set<LogListener>();

/** Reminders and the notification permission ask hook in here. */
export function onMealLogged(listener: LogListener): () => void {
  logListeners.add(listener);
  return () => logListeners.delete(listener);
}

export function buildMeal(input: NewMeal, nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): MealRecord {
  const swapOption = input.swapOption ?? null;
  return {
    id: input.id ?? randomUUID(),
    foodName: input.foodName.trim().slice(0, 120),
    portion: input.portion.trim().slice(0, 80) || '1 serving',
    servings: input.servings,
    caloriesPerServing: Math.max(0, Math.min(5000, Math.round(input.caloriesPerServing))),
    proteinGPerServing: Math.max(0, Math.min(500, Math.round(input.proteinGPerServing * 10) / 10)),
    proteinGAtLog: mealProtein({ proteinGPerServing: input.proteinGPerServing, servings: input.servings }),
    isEstimate: input.isEstimate,
    source: input.source,
    swapId: input.swapId ?? null,
    swapOption,
    countsAsSwap: input.source === 'swap' && swapOption !== null,
    loggedAt: new Date(nowMs).toISOString(),
    timezone: timeZone,
    ...plantFields(input),
  };
}

/** Logs a meal now, or (earlier) on an earlier day at the given time. */
export function logMeal(input: NewMeal, earlier?: { day: LocalDate; atMs: number }): MealRecord | null {
  const outbox = getOutbox();
  if (!outbox) return null;
  const meal = buildMeal(input, earlier?.atMs ?? input.loggedAtMs);
  outbox.enqueue({ kind: 'meal_insert', meal });
  matchFreshPhoto(meal);
  track('meal_logged', earlier ? { source: meal.source, earlierDay: true } : { source: meal.source });
  if (meal.countsAsSwap) track('swap_made');
  if (earlier) earlierLogStore.set({ mealId: meal.id, day: earlier.day });
  else lastLogStore.set({ mealId: meal.id, at: Date.now() });
  momentTriggerStore.set({ trigger: 'meal_logged', at: Date.now() });
  for (const listener of logListeners) listener(meal);
  return meal;
}

/** Several foods in one tap (Talk to log): each is its own meal, and Home reacts once, to all of them. */
export function logMeals(inputs: readonly NewMeal[], earlier?: { day: LocalDate; atMs: number }): MealRecord[] {
  const meals = inputs.map((input) => logMeal(input, earlier)).filter((m): m is MealRecord => m !== null);
  const last = meals[meals.length - 1];
  if (last && meals.length > 1 && !earlier) lastLogStore.set({ mealId: last.id, at: Date.now(), together: meals.map((m) => m.id) });
  return meals;
}

/** Changes a logged meal's portion. Never triggers a celebration or milestone. */
export function editServings(mealId: string, servings: number): void {
  getOutbox()?.enqueue({ kind: 'meal_update', mealId, servings });
}

/** Deletes a logged meal, and its photo. It stops counting toward everything at once. */
export function deleteMeal(mealId: string): void {
  const outbox = getOutbox();
  if (!outbox) return;
  outbox.enqueue({ kind: 'meal_delete', mealId });
  removeMealPhotos(mealId);
}
