// Talk to log (Stage 34): what was said, turned into foods to confirm.
//
// Claude reads it first (the voice-log Edge Function, one AI action): it knows
// dishes and restaurant food, and gives an estimate for each. Past the limit,
// or when Claude can't answer (no key yet, offline, an error), each food is
// looked up in the food list instead, which never runs out. Nothing is logged
// until the person taps Log.

import type { VoiceLogItem } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';
import { looserQueries, portionNumbers, type SpokenFood, splitSpokenFoods, spokenPortion } from '@core/voiceMeal.ts';

import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { searchFoods } from '@/log/api.ts';
import { aiPlantBits, type FoodSearchResult, shownPortion } from '@/log/foods.ts';
import { currentLanguage } from '@/copy/languageState.ts';

export interface VoiceItem {
  key: string;
  name: string;
  /** One serving, as the meal row will say it. */
  portion: string;
  caloriesPerServing: number;
  proteinGPerServing: number;
  servings: number;
  /** Claude's numbers are estimates, and so are the food list's world dishes (Stage 53); the rest of the list isn't. */
  isEstimate: boolean;
  source: 'search' | 'manual';
  /** Stage 43: from Claude, when it gave them. */
  plants?: string[];
  fiberGPerServing?: number;
}

export interface VoiceRead {
  items: VoiceItem[];
  /** Foods heard that the food list didn't have, as said. */
  missed: string[];
  via: 'ai' | 'list';
  /** Set when Claude's limit was what sent it to the food list. */
  limit: AiLimitScope | null;
}

let nextKey = 0;
const newKey = () => `voice-${(nextKey += 1)}`;

function fromAi(item: VoiceLogItem): VoiceItem {
  return {
    key: newKey(),
    name: item.food_name,
    portion: item.portion,
    caloriesPerServing: item.calories,
    proteinGPerServing: item.protein_g,
    servings: 1,
    isEstimate: true,
    source: 'manual',
    ...aiPlantBits(item),
  };
}

export function fromFoodList(food: FoodSearchResult, spoken: SpokenFood): VoiceItem {
  const { portion, servings } = spokenPortion(food.portions, spoken);
  const numbers = portionNumbers(food, portion.grams);
  return {
    key: newKey(),
    name: food.name,
    portion: shownPortion(portion.label),
    caloriesPerServing: numbers.calories,
    proteinGPerServing: numbers.proteinG,
    servings,
    isEstimate: food.estimate === true,
    source: 'search',
  };
}

async function lookUp(spoken: SpokenFood): Promise<VoiceItem | null> {
  for (const query of [spoken.query, ...looserQueries(spoken.query)]) {
    const results = (await searchFoods(query)) ?? [];
    if (results.length > 0) return fromFoodList(results[0], spoken);
  }
  return null;
}

/** Each food said, looked up in the food list. */
export async function readFromFoodList(text: string): Promise<{ items: VoiceItem[]; missed: string[] }> {
  const spoken = splitSpokenFoods(text);
  const found = await Promise.all(spoken.map((s) => lookUp(s).catch(() => null)));
  return {
    items: found.filter((f): f is VoiceItem => f !== null),
    missed: spoken.filter((_, i) => found[i] === null).map((s) => s.said),
  };
}

type AiAnswer = { status: 'ok'; items: VoiceLogItem[] } | { status: 'limit'; scope: AiLimitScope } | { status: 'fallback' };

async function askClaude(text: string): Promise<AiAnswer> {
  try {
    const { data, error } = await getSupabase().functions.invoke('voice-log', { timeout: AI_WAIT_MS['voice-log'], body: { tz: deviceTimeZone(), lang: currentLanguage(), text } });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && Array.isArray(data.items)) return { status: 'ok', items: data.items as VoiceLogItem[] };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

export async function readSpoken(text: string): Promise<VoiceRead> {
  const answer = await askClaude(text);
  if (answer.status === 'ok') return { items: answer.items.map(fromAi), missed: [], via: 'ai', limit: null };
  const list = await readFromFoodList(text);
  return { ...list, via: 'list', limit: answer.status === 'limit' ? answer.scope : null };
}

/** The − and + steps for a food's amount. */
export const VOICE_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] as const;

export function stepServings(current: number, direction: 1 | -1): number {
  if (direction === 1) return VOICE_STEPS.find((s) => s > current + 1e-9) ?? current;
  return [...VOICE_STEPS].reverse().find((s) => s < current - 1e-9) ?? current;
}

export function voiceTotals(items: readonly VoiceItem[]): { proteinG: number; calories: number } {
  let proteinG = 0;
  let calories = 0;
  for (const i of items) {
    proteinG += i.proteinGPerServing * i.servings;
    calories += i.caloriesPerServing * i.servings;
  }
  return { proteinG: Math.round(proteinG), calories: Math.round(calories) };
}

/** Food words the recognizer should expect, so "kefir" isn't heard as "cheaper". */
export const VOICE_HINTS = [
  'protein shake',
  'protein bar',
  'greek yogurt',
  'cottage cheese',
  'oat milk',
  'almond milk',
  'latte',
  'cold brew',
  'kefir',
  'edamame',
  'tempeh',
  'tofu',
  'quinoa',
  'hummus',
  'oatmeal',
  'overnight oats',
  'avocado toast',
  'burrito bowl',
  'chicken breast',
  'salmon',
  'tuna',
  'scrambled eggs',
  'egg whites',
  'whey',
  'acai bowl',
  'poke bowl',
] as const;

/** Stage 53: the same, for Spanish. */
export const VOICE_HINTS_ES = [
  'licuado de proteína',
  'barra de proteína',
  'yogur griego',
  'queso cottage',
  'leche de avena',
  'leche de almendra',
  'café con leche',
  'frijoles',
  'tortilla de maíz',
  'chilaquiles',
  'quesadilla',
  'tacos al pastor',
  'pechuga de pollo',
  'huevos revueltos',
  'claras de huevo',
  'aguacate',
  'plátano',
  'avena',
  'atún',
  'salmón',
  'pupusa',
  'arepa',
  'tamal',
  'pozole',
  'horchata',
  'edamame',
] as const;

/** The food words the recognizer should expect, in the app's language. */
export function voiceHints(): readonly string[] {
  return currentLanguage() === 'es' ? VOICE_HINTS_ES : VOICE_HINTS;
}
