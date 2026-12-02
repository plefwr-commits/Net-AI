// The shape of every Claude response, plus the semantic rules a response must
// meet beyond its shape. A response that fails either is invalid: retried
// once, then the screen shows its fallback.

import { type Schema, s } from './schema.ts';

export interface AiResponseSpec<T> {
  name: string;
  schema: Schema;
  /** Extra rules beyond the shape. Returns a problem, or null when fine. */
  check?: (value: T) => string | null;
}

const foodName = s.string({ minLength: 1, maxLength: 80 });
const portion = s.string({ minLength: 1, maxLength: 60 });

// ---------- Photo scan ----------

export interface PhotoGuess {
  food_name: string;
  portion: string;
  calories: number;
  protein_g: number;
}

export interface PhotoScanResult {
  /** False when Claude is unsure or the photo is unclear: show the top 3 guesses and a search box. */
  confident: boolean;
  /** Best first. Empty when there is no food to see. */
  guesses: PhotoGuess[];
}

export const photoScanSpec: AiResponseSpec<PhotoScanResult> = {
  name: 'photo_scan',
  schema: s.object({
    confident: s.boolean(),
    guesses: s.array(
      s.object({
        food_name: foodName,
        portion,
        calories: s.integer({ min: 0, max: 4000 }),
        protein_g: s.number({ min: 0, max: 300 }),
      }),
      { minItems: 0, maxItems: 3 },
    ),
  }),
  check: (v) => (v.confident && v.guesses.length === 0 ? 'confident with no guess' : null),
};

// ---------- What fits next ----------

export interface WhatFitsResult {
  name: string;
  portion: string;
  kind: 'snack' | 'meal';
  calories: number;
  protein_g: number;
  /** Stage 15: how to make it, for Chef mode. Missing from answers given before it. */
  ingredients?: string[];
  steps?: string[];
}

export const whatFitsSpec: AiResponseSpec<WhatFitsResult> = {
  name: 'what_fits',
  schema: s.object({
    name: foodName,
    portion,
    kind: s.enum(['snack', 'meal']),
    calories: s.integer({ min: 30, max: 2000 }),
    protein_g: s.number({ min: 0, max: 200 }),
    ingredients: s.array(s.string({ minLength: 1, maxLength: 100 }), { minItems: 1, maxItems: 10 }),
    steps: s.array(s.string({ minLength: 1, maxLength: 200 }), { minItems: 1, maxItems: 5 }),
  }),
};

// ---------- Swap It ----------

export interface SwapOriginal {
  name: string;
  portion: string;
  calories: number;
  protein_g: number;
  fiber_g: number;
}

export interface SwapOption extends SwapOriginal {
  /** "+25g protein, same chocolate hit" */
  gain_line: string;
}

export interface SwapResult {
  original: SwapOriginal;
  options: SwapOption[];
}

/** A swap is a real, satisfying portion, never a token snack. */
export const SWAP_MIN_OPTION_KCAL = 150;

const nutrition = {
  name: foodName,
  portion,
  calories: s.integer({ min: 0, max: 5000 }),
  protein_g: s.number({ min: 0, max: 300 }),
  fiber_g: s.number({ min: 0, max: 100 }),
};

export const swapSpec: AiResponseSpec<SwapResult> = {
  name: 'swap',
  schema: s.object({
    original: s.object(nutrition),
    options: s.array(s.object({ ...nutrition, gain_line: s.string({ minLength: 1, maxLength: 80 }) }), {
      minItems: 3,
      maxItems: 3,
    }),
  }),
  check: (v) => {
    const names = v.options.map((o) => o.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) return 'options are not distinct';
    for (const option of v.options) {
      if (option.calories < Math.min(SWAP_MIN_OPTION_KCAL, v.original.calories)) return 'option is a token portion';
      const better = option.protein_g > v.original.protein_g || option.fiber_g > v.original.fiber_g;
      if (!better) return 'option has no more protein or fiber than the original';
    }
    return null;
  },
};

// ---------- Swap recipe ----------

export interface RecipeResult {
  ingredients: string[];
  steps: string[];
}

export const recipeSpec: AiResponseSpec<RecipeResult> = {
  name: 'swap_recipe',
  schema: s.object({
    ingredients: s.array(s.string({ minLength: 1, maxLength: 120 }), { minItems: 1, maxItems: 15 }),
    steps: s.array(s.string({ minLength: 1, maxLength: 240 }), { minItems: 2, maxItems: 8 }),
  }),
};

// ---------- Meal ideas deck ----------

export const MEAL_IDEA_COUNT = 5;
export const MEAL_KINDS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealKind = (typeof MEAL_KINDS)[number];

export interface MealIdea {
  name: string;
  /** Leads with protein: "42g protein, ready in 10 minutes" */
  hook: string;
  portion: string;
  calories: number;
  protein_g: number;
  minutes: number;
  ingredients: string[];
  steps: string[];
}

export interface MealIdeasResult {
  ideas: MealIdea[];
}

/** The deck's shape; `fits` says whether an idea's calories fit the day (the server knows the room). */
export function mealIdeasSpec(fits: (calories: number) => boolean = () => true): AiResponseSpec<MealIdeasResult> {
  return {
    name: 'meal_ideas',
    schema: s.object({
      ideas: s.array(
        s.object({
          name: foodName,
          hook: s.string({ minLength: 1, maxLength: 80 }),
          portion,
          calories: s.integer({ min: 50, max: 2000 }),
          protein_g: s.number({ min: 0, max: 200 }),
          minutes: s.integer({ min: 1, max: 90 }),
          ingredients: s.array(s.string({ minLength: 1, maxLength: 100 }), { minItems: 1, maxItems: 10 }),
          steps: s.array(s.string({ minLength: 1, maxLength: 200 }), { minItems: 1, maxItems: 6 }),
        }),
        { minItems: MEAL_IDEA_COUNT, maxItems: MEAL_IDEA_COUNT },
      ),
    }),
    check: (v) => {
      const names = v.ideas.map((i) => i.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) return 'ideas are not distinct';
      if (v.ideas.some((i) => !fits(i.calories))) return 'an idea does not fit the max';
      return null;
    },
  };
}
