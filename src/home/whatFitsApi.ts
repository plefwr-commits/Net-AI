// What fits next? One Edge Function call. Failures come back as a fallback, and
// the app's own recipes answer instead (ideas/house.ts).

import type { WhatFitsResult } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';

import { getSupabase } from '@/lib/supabase.ts';
import { currentTasteHints } from '@/learn/taste.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { currentLanguage } from '@/copy/languageState.ts';

/** Past this the app's own recipes answer instead. */
const WAIT_MS = 12_000;

export type WhatFitsResponse =
  | { status: 'ok'; suggestion: WhatFitsResult; atMax: boolean }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'fallback' };

/** `workoutBonusKcal`: what today's workouts added to the max, as Home shows it. */
const lines = (v: unknown): string[] | undefined =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string') ? (v as string[]) : undefined;

/** Stage 15: keeps a recipe only when it came whole (an older server sends none). */
function withRecipe(s: WhatFitsResult): WhatFitsResult {
  const ingredients = lines(s.ingredients);
  const steps = lines(s.steps);
  const { ingredients: _i, steps: _s, ...rest } = s;
  return ingredients && steps ? { ...rest, ingredients, steps } : rest;
}

export async function requestWhatFits(eaten: { kcal: number; proteinG: number; workoutBonusKcal?: number }): Promise<WhatFitsResponse> {
  try {
    const { data, error } = await getSupabase().functions.invoke('what-fits', {
      timeout: WAIT_MS,
      body: { tz: deviceTimeZone(), lang: currentLanguage(), eaten_kcal: eaten.kcal, eaten_protein_g: eaten.proteinG, workout_bonus_kcal: eaten.workoutBonusKcal ?? 0, taste: currentTasteHints() },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok') return { status: 'ok', suggestion: withRecipe(data.suggestion as WhatFitsResult), atMax: data.at_max === true };
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}
