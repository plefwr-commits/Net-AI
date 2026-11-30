// Logging, editing and deleting meals. All three are optimistic: they change
// what the phone shows at once and save through the outbox in the background.

import { randomUUID } from 'expo-crypto';

import { mealProtein, type MealRecord } from '@core/meals.ts';
import type { MealSource } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox } from '@/offline/index.ts';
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
}

/** The last meal logged on this phone: Home plays its ripple, haptic and count-up once per log. */
export const lastLogStore = createStore<{ mealId: string; at: number } | null>(null);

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
    id: randomUUID(),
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
  };
}

export function logMeal(input: NewMeal): MealRecord | null {
  const outbox = getOutbox();
  if (!outbox) return null;
  const meal = buildMeal(input);
  outbox.enqueue({ kind: 'meal_insert', meal });
  track('meal_logged', { source: meal.source });
  if (meal.countsAsSwap) track('swap_made');
  lastLogStore.set({ mealId: meal.id, at: Date.now() });
  momentTriggerStore.set({ trigger: 'meal_logged', at: Date.now() });
  for (const listener of logListeners) listener(meal);
  return meal;
}

/** Changes a logged meal's portion. Never triggers a celebration or milestone. */
export function editServings(mealId: string, servings: number): void {
  getOutbox()?.enqueue({ kind: 'meal_update', mealId, servings });
}

/** Deletes a logged meal. It stops counting toward everything at once. */
export function deleteMeal(mealId: string): void {
  getOutbox()?.enqueue({ kind: 'meal_delete', mealId });
}
