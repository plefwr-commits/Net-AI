// What the confirm step shows for any way in: photo guess, search result,
// barcode product or numbers typed in. Each has one or more portions to pick from.

import type { PhotoGuess } from '@core/aiSchemas.ts';
import type { BarcodeFood } from '@core/openFoodFacts.ts';
import type { MealSource } from '@core/types.ts';

export interface PortionOption {
  label: string;
  caloriesPerServing: number;
  proteinGPerServing: number;
}

export interface ConfirmItem {
  name: string;
  source: Extract<MealSource, 'photo' | 'search' | 'barcode' | 'manual'>;
  /** Claude's numbers are estimates; the confirm step says so. */
  isEstimate: boolean;
  portions: PortionOption[];
}

export interface FoodSearchResult {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinGPer100g: number;
  portions: { label: string; grams: number }[];
}

export function fromPhotoGuess(guess: PhotoGuess): ConfirmItem {
  return {
    name: guess.food_name,
    source: 'photo',
    isEstimate: true,
    portions: [{ label: guess.portion, caloriesPerServing: guess.calories, proteinGPerServing: guess.protein_g }],
  };
}

export function fromSearchResult(food: FoodSearchResult): ConfirmItem {
  const portions = (food.portions.length > 0 ? food.portions : [{ label: '100 g', grams: 100 }]).map((p) => ({
    label: p.label,
    caloriesPerServing: Math.round((food.kcalPer100g * p.grams) / 100),
    proteinGPerServing: Math.round((food.proteinGPer100g * p.grams) / 10) / 10,
  }));
  return { name: food.name, source: 'search', isEstimate: false, portions };
}

export function fromBarcode(food: BarcodeFood): ConfirmItem {
  return {
    name: food.name,
    source: 'barcode',
    isEstimate: false,
    portions: [{ label: food.portion, caloriesPerServing: food.caloriesPerServing, proteinGPerServing: food.proteinGPerServing }],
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
