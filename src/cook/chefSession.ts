// What Chef mode cooks (Stage 15). Any screen with a recipe starts a session
// (the recipe, and what "I made it" does there) and opens /cook; Chef mode
// reads it, runs the cook-along, and hands back to that screen.

import { router } from 'expo-router';

import type { RecipeSource } from '@core/recipeLink.ts';

import type { FoodArtName } from '@/art/foodArt.ts';
import { createStore, useStore } from '@/state/store.ts';

export interface ChefRecipe {
  name: string;
  /** Shown in the hero when there is one (a craving's emoji). */
  emoji?: string | null;
  proteinG: number;
  calories: number;
  minutes?: number | null;
  ingredients: readonly string[];
  steps: readonly string[];
  /** Stage 38: how many it serves (the numbers are for one), and where it came from. */
  servings?: number | null;
  source?: RecipeSource | null;
}

export interface ChefSession {
  recipe: ChefRecipe;
  /** The recipe as it was written, for the cookbook, when `recipe` has the amounts for a whole table. */
  keep?: ChefRecipe;
  /** Ingredients already at home, ticked from the start. */
  have?: readonly number[];
  /** Its drawing, when the screen that opened Chef mode knows better than its name says. */
  art?: FoodArtName;
  /** Logs the dish the way the screen that opened Chef mode does. */
  onMade: () => void;
  /** After logging, go Home (where the log plays) rather than back to the opener. */
  homeAfter?: boolean;
}

export const chefSessionStore = createStore<ChefSession | null>(null);

export function useChefSession(): ChefSession | null {
  return useStore(chefSessionStore);
}

/** Opens Chef mode on a recipe. */
export function startChef(session: ChefSession): void {
  chefSessionStore.set(session);
  router.push('/cook');
}
