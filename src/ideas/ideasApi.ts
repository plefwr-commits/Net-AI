// The Meal ideas deck: one Edge Function call deals five ideas with recipes.
// Failures come back as a fallback, and the app's own recipes are dealt instead
// (house.ts).

import type { AiLimitScope } from '@core/aiLimits.ts';
import type { MealIdea, MealKind } from '@core/aiSchemas.ts';

import { getSupabase } from '@/lib/supabase.ts';
import { currentTasteHints } from '@/learn/taste.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { currentLanguage } from '@/copy/languageState.ts';

/** Five recipes take a while to write. Past this the app's own are dealt instead. */
const WAIT_MS = 25_000;

export type MealIdeasResponse =
  | { status: 'ok'; ideas: MealIdea[]; atMax: boolean }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'fallback' };

export async function requestMealIdeas(input: {
  meal: MealKind;
  kcal: number;
  proteinG: number;
  workoutBonusKcal: number;
}): Promise<MealIdeasResponse> {
  try {
    const { data, error } = await getSupabase().functions.invoke('meal-ideas', {
      timeout: WAIT_MS,
      body: {
        tz: deviceTimeZone(), lang: currentLanguage(),
        meal: input.meal,
        eaten_kcal: input.kcal,
        eaten_protein_g: input.proteinG,
        workout_bonus_kcal: input.workoutBonusKcal,
        taste: currentTasteHints(),
      },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && Array.isArray(data.ideas)) return { status: 'ok', ideas: data.ideas as MealIdea[], atMax: data.at_max === true };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}
