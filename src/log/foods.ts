// What the confirm step shows for any way in: photo guess, search result,
// barcode product or numbers typed in. Each has one or more portions to pick from.

import type { PhotoGuess } from '@core/aiSchemas.ts';
import { contentLanguage } from '@core/contentLanguage.ts';
import { portionInSpanish } from '@core/es/portions.ts';
import { dishCalories, dishProtein, type MenuDish } from '@core/menuScan.ts';
import type { BarcodeFood } from '@core/openFoodFacts.ts';
import { type FoodFix, type PlateSize, sameDish, type ScanLogged, SIZE_NAMES, sizedLabel, sizedNumbers } from '@core/scanFixes.ts';
import type { MealSource } from '@core/types.ts';
import type { Usual } from '@core/usuals.ts';

import { copy } from '@/copy/en-US.ts';

export interface PortionOption {
  label: string;
  caloriesPerServing: number;
  proteinGPerServing: number;
  /** Stage 43: from Claude or the package label, when known. */
  fiberGPerServing?: number;
}

export interface ConfirmItem {
  name: string;
  source: Extract<MealSource, 'photo' | 'search' | 'barcode' | 'manual' | 'recent' | 'menu'>;
  /** Claude's numbers are estimates; the confirm step says so. */
  isEstimate: boolean;
  portions: PortionOption[];
  /** Plant names Claude saw (Stage 43); the meal maps them to the plant garden. */
  plants?: readonly string[];
  /** The photo scan's best guess, just as it came. */
  own?: boolean;
  /** Menu Scan: the name as printed, when `name` is a translation, and whether the calories are the menu's own. */
  printedName?: string;
  printedCalories?: boolean;
}

export interface ConfirmChoice {
  portionIndex: number;
  /** How much of it they had. */
  servings: number;
  /** How big the plate was next to what the scan thought (photos only). */
  size: PlateSize;
}

export const FIRST_CHOICE: ConfirmChoice = { portionIndex: 0, servings: 1, size: 1 };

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

export function fromPhotoGuess(guess: PhotoGuess, own = false): ConfirmItem {
  const { fiberGPerServing, plants } = aiPlantBits(guess);
  return {
    name: guess.food_name,
    source: 'photo',
    isEstimate: true,
    ...(own ? { own } : {}),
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

/** A dish on a scanned menu, as one order of it. */
export function fromMenuDish(dish: MenuDish): ConfirmItem {
  return {
    name: dish.name,
    source: 'menu',
    isEstimate: true,
    portions: [{ label: copy.menu.portion, caloriesPerServing: dishCalories(dish), proteinGPerServing: dishProtein(dish) }],
    ...(dish.original_name ? { printedName: dish.original_name } : {}),
    ...(dish.printed_calories === undefined ? {} : { printedCalories: true }),
  };
}

/** What they fixed last time the scan read this dish, ready to log again. */
export function fromFix(fix: FoodFix): ConfirmItem {
  return {
    name: fix.name,
    source: 'photo',
    isEstimate: fix.isEstimate,
    portions: [
      {
        label: fix.portion,
        caloriesPerServing: fix.calories,
        proteinGPerServing: fix.proteinG,
        ...(fix.fiberG === null ? {} : { fiberGPerServing: fix.fiberG }),
      },
    ],
    ...(fix.plants === null ? {} : { plants: fix.plants }),
  };
}

/** The chosen portion at the size they said the plate was: what gets logged. */
export function chosenPortion(item: ConfirmItem, choice: ConfirmChoice): PortionOption {
  const portion = item.portions[choice.portionIndex] ?? item.portions[0];
  if (choice.size === 1) return portion;
  const { calories, proteinG, fiberG } = sizedNumbers({ calories: portion.caloriesPerServing, proteinG: portion.proteinGPerServing, fiberG: portion.fiberGPerServing }, choice.size);
  return {
    label: sizedLabel(portion.label, choice.size, copy.scan.compared[SIZE_NAMES[choice.size]]),
    caloriesPerServing: calories,
    proteinGPerServing: proteinG,
    ...(fiberG === null ? {} : { fiberGPerServing: fiberG }),
  };
}

/** The name and numbers they typed over the scan's. The numbers are for the whole plate. */
export function withDetails(item: ConfirmItem, choice: ConfirmChoice, typed: { name: string; calories: number; proteinG: number }): { item: ConfirmItem; choice: ConfirmChoice } {
  const name = typed.name.trim() || item.name;
  const portion = chosenPortion(item, choice);
  const sameNumbers = typed.calories === portion.caloriesPerServing && typed.proteinG === portion.proteinGPerServing;
  if (name === item.name && sameNumbers) return { item, choice };
  // Another dish has other plants: its name finds them.
  const { own: _, plants, ...rest } = item;
  const sameFood = sameDish(name, item.name);
  const kept = { ...rest, name, ...(sameFood && plants ? { plants } : {}) };
  const without = (p: PortionOption): PortionOption => (sameFood ? p : { label: p.label, caloriesPerServing: p.caloriesPerServing, proteinGPerServing: p.proteinGPerServing });
  if (sameNumbers) return { item: { ...kept, portions: item.portions.map(without) }, choice };
  return {
    item: { ...kept, isEstimate: false, portions: [{ ...without(portion), caloriesPerServing: typed.calories, proteinGPerServing: typed.proteinG }] },
    choice: { ...choice, portionIndex: 0, size: 1 },
  };
}

/**
 * A meal logged from a scanned photo, as the phone remembers it: the whole
 * plate. For something picked from the search, the amount is the plate ("1 1/2 x
 * 1 cup"); for the scan's own answer, how much they had of it is left out.
 */
export function plateLogged(item: ConfirmItem, choice: ConfirmChoice): ScanLogged {
  const portion = item.portions[choice.portionIndex] ?? item.portions[0];
  const per = { calories: portion.caloriesPerServing, proteinG: portion.proteinGPerServing, fiberG: portion.fiberGPerServing };
  const whole = item.source === 'photo';
  return {
    own: item.own === true,
    name: item.name,
    portion: whole ? portion.label : copy.home.servings(choice.servings, portion.label),
    ...sizedNumbers(per, whole ? 1 : choice.servings),
    plants: item.plants ?? null,
    isEstimate: item.isEstimate,
    size: whole ? choice.size : 1,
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
