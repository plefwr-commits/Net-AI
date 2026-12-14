// The recipe for one swap card, loaded when the user taps it. Cached on the
// swap row, so each card's recipe is generated at most once. Part of the swap:
// it does not use an AI action.

import type { EatingStyle } from '../_shared/core/personal.ts';
import { type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { type RecipeResult, recipeSpec, type SwapOption } from '../_shared/core/aiSchemas.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, RECIPE_SYSTEM, recipeContent } from '../_shared/prompts.ts';

export interface StoredSwap {
  userId: string;
  options: SwapOption[];
  recipes: Record<string, RecipeResult>;
}

export interface RecipeStore {
  loadSwap(swapId: string): Promise<StoredSwap | null>;
  saveRecipe(swapId: string, option: number, recipe: RecipeResult): Promise<void>;
}

export interface RecipeDeps {
  authenticate(req: Request): Promise<Caller | null>;
  store: RecipeStore;
  claude: ClaudeMessagesApi;
  model: string;
  /** Stage 11: the eating style the recipe follows. */
  loadEating?: (userId: string) => Promise<EatingStyle | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleSwapRecipe(req: Request, deps: RecipeDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const swapId = typeof body.swap_id === 'string' && UUID.test(body.swap_id) ? body.swap_id : null;
  const option = typeof body.option === 'number' && Number.isInteger(body.option) ? body.option : -1;
  if (!swapId || option < 0 || option > 2) return json({ error: 'bad_request' }, 400);

  const swap = await deps.store.loadSwap(swapId);
  if (!swap || swap.userId !== caller.userId) return json({ error: 'not_found' }, 404);
  const choice = swap.options[option];
  if (!choice) return json({ error: 'not_found' }, 404);

  const cached = swap.recipes[String(option)];
  if (cached) return json({ status: 'ok', recipe: cached, cached: true });

  const result = await callStructured({
    lang: aiLanguage(body.lang),
    api: deps.claude,
    model: deps.model,
    spec: recipeSpec,
    system: RECIPE_SYSTEM,
    content: recipeContent(choice, (await deps.loadEating?.(caller.userId).catch(() => null)) ?? null),
    ...AI_CALL_LIMITS.swap_recipe,
  });
  if (!result.ok) return json({ status: 'fallback' });
  try {
    await deps.store.saveRecipe(swapId, option, result.value);
  } catch {
    // The recipe still goes back to the phone; it just isn't cached.
  }
  return json({ status: 'ok', recipe: result.value, cached: false });
}
