// The shape of every Claude response, plus the semantic rules a response must
// meet beyond its shape. A response that fails either is invalid: retried
// once, then the screen shows its fallback.

import { LINK_MAX_INGREDIENTS, LINK_MAX_POWER_UPS, LINK_MAX_STEPS } from './recipeLink.ts';
import { MENU_PAGE_SCHEMA, type MenuPageAnswer, menuPageProblem } from './menuScan.ts';
import { type Schema, s } from './schema.ts';
import { VOICE_MAX_ITEMS } from './voiceMeal.ts';
import { INTENSITIES, type Intensity, WORKOUT_ACTIVITIES, type WorkoutActivity } from './workouts.ts';

export interface AiResponseSpec<T> {
  name: string;
  schema: Schema;
  /** Extra rules beyond the shape. Returns a problem, or null when fine. */
  check?: (value: T) => string | null;
  /** Its words are copied from something the person photographed (a menu), so the phrases Claude may not write are allowed: a "Cheat Day Burger" keeps its name. */
  copied?: boolean;
}

const foodName = s.string({ minLength: 1, maxLength: 80 });
const portion = s.string({ minLength: 1, maxLength: 60 });
/** Plain plant names in a food (Stage 43): the app maps them to its plant list. */
const plantNames = s.array(s.string({ minLength: 1, maxLength: 40 }), { minItems: 0, maxItems: 16 });

// ---------- Photo scan ----------

export interface PhotoGuess {
  food_name: string;
  portion: string;
  calories: number;
  protein_g: number;
  /** Stage 43. An older server leaves these out, so the app treats them as optional. */
  fiber_g: number;
  /** The plants in it, plain names ("black beans", "spinach"), for the plant garden. */
  plants: string[];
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
        fiber_g: s.number({ min: 0, max: 80 }),
        plants: plantNames,
      }),
      { minItems: 0, maxItems: 3 },
    ),
  }),
  check: (v) => (v.confident && v.guesses.length === 0 ? 'confident with no guess' : null),
};

// ---------- Talk to log (Stage 34) ----------

export interface VoiceLogItem {
  food_name: string;
  /** The whole amount said ("2 large", "1 cup"). */
  portion: string;
  /** For that whole amount. */
  calories: number;
  protein_g: number;
  /** Stage 43, for that whole amount. Optional in the app (older server). */
  fiber_g: number;
  plants: string[];
}

export interface VoiceLogResult {
  /** In the order said. Empty when nothing said was food or drink. */
  items: VoiceLogItem[];
}

export const voiceLogSpec: AiResponseSpec<VoiceLogResult> = {
  name: 'voice_log',
  schema: s.object({
    items: s.array(
      s.object({
        food_name: foodName,
        portion,
        calories: s.integer({ min: 0, max: 3000 }),
        protein_g: s.number({ min: 0, max: 250 }),
        fiber_g: s.number({ min: 0, max: 80 }),
        plants: plantNames,
      }),
      { minItems: 0, maxItems: VOICE_MAX_ITEMS },
    ),
  }),
  // 4 calories a gram: protein can't hold more energy than the food does.
  check: (v) => (v.items.some((i) => i.protein_g * 4 > i.calories + 20) ? 'protein above calories' : null),
};

// ---------- Eating out (Stage 36) ----------

export interface EatingOutPowerUp {
  /** On the chip: "Double chicken". */
  name: string;
  /** After "with" in the logged meal: "double chicken". */
  adds: string;
  calories: number;
  protein_g: number;
}

export interface EatingOutPick {
  name: string;
  portion: string;
  calories: number;
  protein_g: number;
  /** One short line on why it's a strong protein order. */
  why: string;
  power_ups: EatingOutPowerUp[];
}

export interface EatingOutResult {
  /** The place as people say it, or the kind of food ("Chipotle", "Thai food"). */
  place: string;
  /** Empty when it isn't a place to eat. */
  picks: EatingOutPick[];
}

export const EATING_OUT_MAX_PICKS = 6;

const fitsCalories = (x: { protein_g: number; calories: number }) => x.protein_g * 4 <= x.calories + 20;

export const eatingOutSpec: AiResponseSpec<EatingOutResult> = {
  name: 'eating_out',
  schema: s.object({
    place: s.string({ minLength: 1, maxLength: 60 }),
    picks: s.array(
      s.object({
        name: foodName,
        portion,
        calories: s.integer({ min: 50, max: 3000 }),
        protein_g: s.number({ min: 0, max: 250 }),
        why: s.string({ minLength: 1, maxLength: 70 }),
        power_ups: s.array(
          s.object({
            name: s.string({ minLength: 1, maxLength: 40 }),
            adds: s.string({ minLength: 1, maxLength: 40 }),
            calories: s.integer({ min: 0, max: 1500 }),
            // A power-up only ever adds protein.
            protein_g: s.number({ min: 1, max: 150 }),
          }),
          { minItems: 0, maxItems: 3 },
        ),
      }),
      { minItems: 0, maxItems: EATING_OUT_MAX_PICKS },
    ),
  }),
  check: (v) => (v.picks.some((p) => !fitsCalories(p) || p.power_ups.some((u) => !fitsCalories(u))) ? 'protein above calories' : null),
};

// ---------- Menu Scan ----------

/** One photographed page of a menu. */
export const menuPageSpec: AiResponseSpec<MenuPageAnswer> = { name: 'menu_scan', schema: MENU_PAGE_SCHEMA, check: menuPageProblem, copied: true };

// ---------- Recipe from a link (Stage 38) ----------

export interface RecipeLinkPowerUp {
  name: string;
  ingredient: string;
  /** The index of the ingredient it takes the place of, or -1 when it's added. */
  replaces: number;
  how: string;
  /** The change for one serving. */
  protein_g: number;
  calories: number;
}

export interface RecipeLinkResult {
  /** "recipe": the post or page has it; "dish": only the dish (a classic version of it); "none": not food. */
  found: 'recipe' | 'dish' | 'none';
  name: string;
  servings: number;
  minutes: number;
  ingredients: string[];
  steps: string[];
  /** For one serving. */
  calories: number;
  protein_g: number;
  hook: string;
  /** Empty when everything in it fits how they eat. */
  heads_up: string;
  power_ups: RecipeLinkPowerUp[];
}

export const recipeLinkSpec: AiResponseSpec<RecipeLinkResult> = {
  name: 'recipe_link',
  schema: s.object({
    found: s.enum(['recipe', 'dish', 'none']),
    name: s.string({ minLength: 1, maxLength: 80 }),
    servings: s.integer({ min: 1, max: 16 }),
    minutes: s.integer({ min: 1, max: 720 }),
    ingredients: s.array(s.string({ minLength: 1, maxLength: 140 }), { minItems: 0, maxItems: LINK_MAX_INGREDIENTS }),
    steps: s.array(s.string({ minLength: 1, maxLength: 260 }), { minItems: 0, maxItems: LINK_MAX_STEPS }),
    calories: s.integer({ min: 0, max: 3000 }),
    protein_g: s.number({ min: 0, max: 250 }),
    hook: s.string({ minLength: 0, maxLength: 60 }),
    heads_up: s.string({ minLength: 0, maxLength: 90 }),
    power_ups: s.array(
      s.object({
        name: s.string({ minLength: 1, maxLength: 40 }),
        ingredient: s.string({ minLength: 1, maxLength: 120 }),
        replaces: s.integer({ min: -1, max: LINK_MAX_INGREDIENTS - 1 }),
        how: s.string({ minLength: 1, maxLength: 160 }),
        // A power-up only ever adds protein.
        protein_g: s.number({ min: 1, max: 80 }),
        calories: s.integer({ min: -400, max: 800 }),
      }),
      { minItems: 0, maxItems: LINK_MAX_POWER_UPS },
    ),
  }),
  check: (v) => {
    if (v.found === 'none') return null;
    if (v.ingredients.length < 2 || v.steps.length < 1) return 'a recipe needs ingredients and steps';
    if (v.calories < 50) return 'too few calories for a serving';
    if (!fitsCalories(v)) return 'protein above calories';
    for (const u of v.power_ups) {
      if (u.replaces >= v.ingredients.length) return 'power-up replaces an ingredient that is not there';
      const after = { protein_g: v.protein_g + u.protein_g, calories: v.calories + u.calories };
      if (after.calories < 50 || !fitsCalories(after)) return 'power-up protein above calories';
    }
    return null;
  },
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

// ---------- Workout ideas (Stage 20) ----------

export const WORKOUT_IDEA_COUNT = 3;

export interface AiWorkoutIdea {
  name: string;
  hook: string;
  activity: WorkoutActivity;
  intensity: Intensity;
  rounds: number;
  /** seconds 0 means a move done by reps (no timer). */
  moves: { name: string; detail: string; seconds: number }[];
}

export interface WorkoutIdeasResult {
  workouts: AiWorkoutIdea[];
}

/** Three different workouts that fit the minutes asked for (timed moves can't run past half again). */
export function workoutIdeasSpec(minutes: number): AiResponseSpec<WorkoutIdeasResult> {
  return {
    name: 'workout_ideas',
    schema: s.object({
      workouts: s.array(
        s.object({
          name: s.string({ minLength: 1, maxLength: 40 }),
          hook: s.string({ minLength: 1, maxLength: 70 }),
          activity: s.enum(WORKOUT_ACTIVITIES),
          intensity: s.enum(INTENSITIES),
          rounds: s.integer({ min: 1, max: 6 }),
          moves: s.array(
            s.object({
              name: s.string({ minLength: 1, maxLength: 50 }),
              detail: s.string({ minLength: 1, maxLength: 40 }),
              seconds: s.integer({ min: 0, max: 3600 }),
            }),
            { minItems: 2, maxItems: 10 },
          ),
        }),
        { minItems: WORKOUT_IDEA_COUNT, maxItems: WORKOUT_IDEA_COUNT },
      ),
    }),
    check: (v) => {
      const names = v.workouts.map((w) => w.name.trim().toLowerCase());
      if (new Set(names).size !== names.length) return 'workouts are not distinct';
      for (const w of v.workouts) {
        const timed = w.moves.reduce((n, m) => n + m.seconds, 0) * w.rounds;
        if (timed > minutes * 60 * 1.5) return `${w.name} runs too long`;
      }
      return null;
    },
  };
}
