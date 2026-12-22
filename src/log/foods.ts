// What the confirm step shows for any way in: photo guess, search result,
// barcode product or numbers typed in. Each has one or more portions to pick from.

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { contentLanguage } from '@core/contentLanguage.ts';
import { portionInSpanish } from '@core/es/portions.ts';
import type { BarcodeFood } from '@core/openFoodFacts.ts';
import type { MealSource } from '@core/types.ts';
import type { Usual } from '@core/usuals.ts';

export interface PortionOption {
  label: string;
  caloriesPerServing: number;
  proteinGPerServing: number;
  /** Stage 43: from Claude or the package label, when known. */
  fiberGPerServing?: number;
}

export interface ConfirmItem {
  name: string;
  source: Extract<MealSource, 'photo' | 'search' | 'barcode' | 'manual' | 'recent'>;
  /** Claude's numbers are estimates; the confirm step says so. */
  isEstimate: boolean;
  portions: PortionOption[];
  /** Plant names Claude saw (Stage 43); the meal maps them to the plant garden. */
  plants?: readonly string[];
}

export interface FoodSearchResult {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinGPer100g: number;
  portions: { label: string; grams: number }[];
  /** Stage 53: a world dish whose numbers are for a typical recipe, so the confirm step says it's an estimate. */
  estimate?: boolean;
}

/** Stage 53: where world dishes in the food list come from (their numbers are estimates). */
export const WORLD_FOODS_SOURCE = 'net_ai_world';

/** A food list row as the app reads it: the Spanish name when the app is in Spanish and the list has one. */
export function foodFromSearchRow(row: Record<string, unknown>, spanish: boolean): FoodSearchResult {
  return {
    id: Number(row.id),
    name: spanish && typeof row.name_es === 'string' && row.name_es !== '' ? row.name_es : String(row.name),
    kcalPer100g: Number(row.kcal_per_100g),
    proteinGPer100g: Number(row.protein_g_per_100g),
    portions: Array.isArray(row.portions) ? (row.portions as FoodSearchResult['portions']) : [],
    estimate: row.data_source === WORLD_FOODS_SOURCE,
  };
}

/** Fiber and plants from Claude, left out when an older server didn't send them. */
export function aiPlantBits(answer: { fiber_g?: unknown; plants?: unknown }): { fiberGPerServing?: number; plants?: string[] } {
  const fiber = typeof answer.fiber_g === 'number' && Number.isFinite(answer.fiber_g) && answer.fiber_g >= 0 ? answer.fiber_g : null;
  const plants = Array.isArray(answer.plants) ? answer.plants.filter((p): p is string => typeof p === 'string' && p.trim() !== '') : null;
  return { ...(fiber === null ? {} : { fiberGPerServing: fiber }), ...(plants === null ? {} : { plants }) };
}

export function fromPhotoGuess(guess: PhotoGuess): ConfirmItem {
  const { fiberGPerServing, plants } = aiPlantBits(guess);
  return {
    name: guess.food_name,
    source: 'photo',
    isEstimate: true,
    portions: [
      {
        label: guess.portion,
        caloriesPerServing: guess.calories,
        proteinGPerServing: guess.protein_g,
        ...(fiberGPerServing === undefined ? {} : { fiberGPerServing }),
      },
    ],
    ...(plants === undefined ? {} : { plants }),
  };
}

/** Stage 53: a food list portion as the confirm step shows it, in Spanish when the app is. */
export function shownPortion(label: string): string {
  return contentLanguage() === 'es' ? portionInSpanish(label) : label;
}

export function fromSearchResult(food: FoodSearchResult): ConfirmItem {
  const portions = (food.portions.length > 0 ? food.portions : [{ label: '100 g', grams: 100 }]).map((p) => ({
    label: shownPortion(p.label),
    caloriesPerServing: Math.round((food.kcalPer100g * p.grams) / 100),
    proteinGPerServing: Math.round((food.proteinGPer100g * p.grams) / 10) / 10,
  }));
  return { name: food.name, source: 'search', isEstimate: food.estimate === true, portions };
}

export function fromBarcode(food: BarcodeFood): ConfirmItem {
  return {
    name: food.name,
    source: 'barcode',
    isEstimate: false,
    portions: [
      {
        label: food.portion,
        caloriesPerServing: food.caloriesPerServing,
        proteinGPerServing: food.proteinGPerServing,
        ...(food.fiberGPerServing === undefined ? {} : { fiberGPerServing: food.fiberGPerServing }),
      },
    ],
  };
}

/** Something logged before, found by searching: the same portion and numbers as last time. */
export function fromPast(past: Usual): ConfirmItem {
  return {
    name: past.foodName,
    source: 'recent',
    isEstimate: past.isEstimate,
    portions: [
      {
        label: past.portion,
        caloriesPerServing: past.caloriesPerServing,
        proteinGPerServing: past.proteinGPerServing,
        ...(past.fiberGPerServing === undefined ? {} : { fiberGPerServing: past.fiberGPerServing }),
      },
    ],
    ...(past.plants === undefined ? {} : { plants: past.plants }),
  };
}

/** Numbers typed in (Stage 9): the user's own, so not an estimate. */
export function fromTyped(input: { name: string; calories: number; proteinG: number }, fallbackName: string): ConfirmItem {
  return {
    name: input.name.trim() || fallbackName,
    source: 'manual',
    isEstimate: false,
    portions: [{ label: '1 serving', caloriesPerServing: input.calories, proteinGPerServing: input.proteinG }],
  };
}
