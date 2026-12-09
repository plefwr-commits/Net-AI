// Meals as the app holds them, and per-day totals computed from meal rows.
// Totals match the database's generated columns: calories round to whole
// numbers, protein to one decimal.

import { toAppDay } from './days.ts';
import type { DayTotals, LocalDate, MealSource } from './types.ts';

export interface MealRecord {
  id: string;
  foodName: string;
  /** One serving, e.g. "1 bowl (350 g)". */
  portion: string;
  servings: number;
  caloriesPerServing: number;
  proteinGPerServing: number;
  /** Protein when first logged. Editing never changes it. */
  proteinGAtLog: number;
  isEstimate: boolean;
  source: MealSource;
  swapId: string | null;
  swapOption: number | null;
  /** This meal is the chosen, logged option of a swap (counts as a swap made). */
  countsAsSwap: boolean;
  /** UTC instant, ISO 8601. */
  loggedAt: string;
  /** IANA zone the meal was logged in. */
  timezone: string;
  /** Stage 43: plant keys from the AI or a recipe (null or missing: found in the name). */
  plants?: readonly string[] | null;
  /** Stage 43: fiber per serving from the AI or a recipe (null or missing: estimated). */
  fiberGPerServing?: number | null;
}

export function roundProtein(g: number): number {
  return Math.round(g * 10) / 10;
}

export function mealCalories(meal: Pick<MealRecord, 'caloriesPerServing' | 'servings'>): number {
  return Math.round(meal.caloriesPerServing * meal.servings);
}

export function mealProtein(meal: Pick<MealRecord, 'proteinGPerServing' | 'servings'>): number {
  return roundProtein(meal.proteinGPerServing * meal.servings);
}

/** Protein that counts toward celebrations and milestones (see DayTotals). */
export function mealRewardProtein(meal: MealRecord): number {
  return Math.min(mealProtein(meal), meal.proteinGAtLog);
}

/** Portion steps offered when confirming or editing a meal. */
export const SERVING_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;

/** Per-app-day totals from meal rows, bucketed in the device's current timezone. */
export function daysFromMeals(meals: Iterable<MealRecord>, timeZone: string): DayTotals[] {
  const byDay = new Map<LocalDate, DayTotals>();
  for (const meal of meals) {
    const local = toAppDay(meal.loggedAt, timeZone);
    let day = byDay.get(local.date);
    if (!day) {
      day = { date: local.date, mealCount: 0, calories: 0, proteinG: 0, rewardProteinG: 0, swapsMade: 0, firstLogMinutes: null };
      byDay.set(local.date, day);
    }
    day.mealCount += 1;
    day.calories += mealCalories(meal);
    day.proteinG += mealProtein(meal);
    day.rewardProteinG += mealRewardProtein(meal);
    if (meal.countsAsSwap) day.swapsMade += 1;
    day.firstLogMinutes = day.firstLogMinutes === null ? local.minutes : Math.min(day.firstLogMinutes, local.minutes);
  }
  return [...byDay.values()]
    .map((d) => ({ ...d, proteinG: roundProtein(d.proteinG), rewardProteinG: roundProtein(d.rewardProteinG) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Meals logged during an app day, oldest first. */
export function mealsOnDay(meals: Iterable<MealRecord>, date: LocalDate, timeZone: string): MealRecord[] {
  return [...meals]
    .filter((m) => toAppDay(m.loggedAt, timeZone).date === date)
    .sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt));
}
