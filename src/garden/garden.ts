// Stage 43: the plant garden on the phone. Meals (the last snapshot plus the
// outbox) become this week's garden, today's fiber and the last four weeks.
// A garden reaching 10, 20 or 30 plants celebrates once; the first look at a
// week is the baseline, so opening the app with a full garden never replays it.

import { addDays, toAppDay, weekStart } from '@core/days.ts';
import type { MealRecord } from '@core/meals.ts';
import { fiberOn, fiberTargetG, type Garden, gardenFor, type GardenMeal, mealFiber, newPlantsIn } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { createStore } from '@/state/store.ts';

export function gardenMeals(meals: Iterable<MealRecord>, timeZone: string): GardenMeal[] {
  return [...meals].map((m) => ({
    id: m.id,
    foodName: m.foodName,
    date: toAppDay(m.loggedAt, timeZone).date,
    loggedAt: m.loggedAt,
    servings: m.servings,
    plants: m.plants ?? null,
    fiberGPerServing: m.fiberGPerServing ?? null,
  }));
}

export interface GardenNow {
  garden: Garden;
  /** The three weeks before this one, newest first (each a whole Monday-to-Sunday week). */
  pastWeeks: Garden[];
  fiberToday: number;
  fiberTarget: number;
  /** Today's meals with fiber, most fiber first. */
  fiberMeals: { id: string; foodName: string; fiberG: number }[];
  /** The most plants in any of the last four weeks. */
  best: number;
}

export function gardenNow(input: {
  meals: Iterable<MealRecord>;
  timeZone: string;
  today: LocalDate;
  maintainCalories: number;
  pregnantOrBreastfeeding: boolean;
}): GardenNow {
  const meals = gardenMeals(input.meals, input.timeZone);
  const start = weekStart(input.today);
  const garden = gardenFor(start, input.today, meals);
  const pastWeeks = [1, 2, 3].map((n) => {
    const from = addDays(start, -7 * n);
    return gardenFor(from, addDays(from, 6), meals);
  });
  const fiberMeals = meals
    .filter((m) => m.date === input.today)
    .map((m) => ({ id: m.id, foodName: m.foodName, fiberG: mealFiber(m) }))
    .filter((m) => m.fiberG > 0)
    .sort((a, b) => b.fiberG - a.fiberG);
  return {
    garden,
    pastWeeks,
    fiberToday: fiberOn(input.today, meals),
    fiberTarget: fiberTargetG(input.maintainCalories, input.pregnantOrBreastfeeding),
    fiberMeals,
    best: Math.max(garden.count, ...pastWeeks.map((w) => w.count)),
  };
}

/** How many plants a just-logged meal added to the week (for the "+2 new plants" chip). */
export function newPlantCount(mealIds: readonly string[], garden: Garden): number {
  return mealIds.reduce((sum, id) => sum + newPlantsIn(id, garden).length, 0);
}

// ---------------------------------------------------------------- celebrations

/** A garden stage just reached on this phone (10, 20 or 30 plants), celebrated once. */
export const gardenStageStore = createStore<{ weekStart: LocalDate; stage: number } | null>(null);

let seen: { weekStart: LocalDate; stage: number } | null = null;

export function noteGarden(garden: Garden): void {
  if (!seen || seen.weekStart !== garden.weekStart) {
    seen = { weekStart: garden.weekStart, stage: garden.stage };
    return;
  }
  if (garden.stage > seen.stage) {
    gardenStageStore.set({ weekStart: garden.weekStart, stage: garden.stage });
    track('garden_stage', { stage: garden.stage });
  }
  seen = { weekStart: garden.weekStart, stage: garden.stage };
}

export function resetGardenState(): void {
  seen = null;
  gardenStageStore.set(null);
}
