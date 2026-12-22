// Swap It calls: three cards (one AI action), then a recipe per tapped card
// (cached, not counted).

import type { RecipeResult, SwapOption, SwapOriginal } from '@core/aiSchemas.ts';
import type { AiLimitScope } from '@core/aiLimits.ts';

import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { currentLanguage } from '@/copy/languageState.ts';

export type SwapResponse =
  | { status: 'ok'; swapId: string; original: SwapOriginal; options: SwapOption[] }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'fallback' };

export async function requestSwap(craving: string): Promise<SwapResponse> {
  try {
    const { data, error } = await getSupabase().functions.invoke('swap', { timeout: AI_WAIT_MS.swap, body: { tz: deviceTimeZone(), lang: currentLanguage(), craving } });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && data.swap_id) {
      return { status: 'ok', swapId: String(data.swap_id), original: data.original as SwapOriginal, options: data.options as SwapOption[] };
    }
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}

export type RecipeResponse = { status: 'ok'; recipe: RecipeResult } | { status: 'fallback' };

export async function requestRecipe(swapId: string, option: number): Promise<RecipeResponse> {
  try {
    const { data, error } = await getSupabase().functions.invoke('swap-recipe', { timeout: AI_WAIT_MS['swap-recipe'], body: { swap_id: swapId, option, lang: currentLanguage() } });
    if (error || !data || data.status !== 'ok') return { status: 'fallback' };
    return { status: 'ok', recipe: data.recipe as RecipeResult };
  } catch {
    return { status: 'fallback' };
  }
}
