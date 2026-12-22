// The app's own recipes, dealt the way Claude's ideas are: for when Claude can't
// be reached, or today's AI uses are spent. "What fits next?" and Meal ideas
// always have an answer, offline too, and it follows the same rules: how someone
// eats, protein first, inside the day's calories, and light at the max.

import type { MealIdea, MealKind, WhatFitsResult } from './aiSchemas.ts';
import { firstPick, type Recipe, type RecipePrefs, recipesFor } from './recipes.ts';
import type { LocalDate } from './types.ts';

/** Below this much room nothing has to fit it: light, protein-rich dishes instead (the server's rule). */
export const HOUSE_MIN_ROOM_KCAL = 150;
/** Over the room by this much still fits (the server's rule). */
export const HOUSE_FIT_TOLERANCE_KCAL = 25;
export const HOUSE_DEAL = 5;
/** What counts as light at the max. */
export const HOUSE_LIGHT_KCAL = 300;

export interface HouseDay {
  date: LocalDate;
  /** Calories still open today. */
  roomKcal: number;
  /** At or over the max already. */
  atMax: boolean;
  /** A max to stay inside. Off when the plan is a target to reach, so nothing is ruled out as too much. */
  hasMax: boolean;
}

const density = (r: Recipe) => r.proteinG / Math.max(1, r.calories);

/** The light dishes with the most protein for their calories; the smallest ones when few are light. */
function lightest(dishes: Recipe[], count: number): Recipe[] {
  const light = dishes.filter((r) => r.calories <= HOUSE_LIGHT_KCAL);
  const pool = light.length >= count ? light : [...dishes].sort((a, b) => a.calories - b.calories).slice(0, count);
  return pool.sort((a, b) => density(b) - density(a));
}

/**
 * The meal's dishes for today, best first. With room, everything that fits it,
 * in the order the person likes, turned a little each day and each deal. With
 * hardly any room, the most protein for the fewest calories.
 */
function ordered(meal: MealKind, prefs: RecipePrefs, day: HouseDay, turn: number, count: number): Recipe[] {
  const all = recipesFor(meal, prefs);
  if (all.length === 0) return [];
  const tight = day.hasMax && (day.atMax || day.roomKcal < HOUSE_MIN_ROOM_KCAL);
  const fits = day.hasMax && !tight ? all.filter((r) => r.calories <= day.roomKcal + HOUSE_FIT_TOLERANCE_KCAL) : [];
  // At the max, or nothing in this meal is small enough: light protein, snacks included.
  const light = tight || (day.hasMax && fits.length === 0);
  const pool = light ? lightest([...all, ...(meal === 'snack' ? [] : recipesFor('snack', prefs))], count) : day.hasMax ? fits : all;
  const start = ((light ? 0 : firstPick(pool, day.date, prefs)) + turn * count) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)].slice(0, count);
}

/** Five ideas for the Meal ideas deck (fewer when a strict way of eating has fewer). */
export function houseIdeas(meal: MealKind, prefs: RecipePrefs, day: HouseDay, turn: number, portion: string): MealIdea[] {
  return ordered(meal, prefs, day, turn, HOUSE_DEAL).map((r) => ({
    name: r.name,
    hook: r.hook,
    portion,
    calories: r.calories,
    protein_g: r.proteinG,
    minutes: r.minutes,
    ingredients: [...r.ingredients],
    steps: [...r.steps],
  }));
}

/** One dish for "What fits next?": of today's few, the one with the most protein. */
export function houseFit(meal: MealKind, prefs: RecipePrefs, day: HouseDay, turn: number, portion: string): WhatFitsResult | null {
  const best = ordered(meal, prefs, day, turn, 3).sort((a, b) => b.proteinG - a.proteinG)[0];
  if (!best) return null;
  return {
    name: best.name,
    portion,
    kind: best.meal === 'snack' ? 'snack' : 'meal',
    calories: best.calories,
    protein_g: best.proteinG,
    ingredients: [...best.ingredients],
    steps: [...best.steps],
  };
}
