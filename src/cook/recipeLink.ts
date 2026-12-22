// Recipe from a link (Stage 38), on the phone. A link (or a caption pasted in)
// goes to the recipe-link Edge Function, which opens it and has Claude turn it
// into a recipe with power-ups (one AI action). From the recipe: cook it in
// Chef mode, save it to the Cookbook with its creator's name, put its
// ingredients on the shopping list, or log a serving. The power-ups chosen go
// with it everywhere.

import { Linking } from 'react-native';

import { type AiLimitScope, isAiLimitScope } from '@core/aiLimits.ts';
import { isOpenableLink, type LinkRecipe, type LinkSite, LINK_SITES, parseLinkRecipe, type PoweredRecipe, withPowerUps } from '@core/recipeLink.ts';

import { track } from '@/analytics/index.ts';
import { type ChefRecipe, startChef } from '@/cook/chefSession.ts';
import { setRecipeSaved } from '@/cook/cookbook.ts';
import { addToShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { currentLanguage } from '@/copy/languageState.ts';

export type GrabResult =
  | { status: 'ok'; recipe: LinkRecipe; limit: AiLimitScope | null }
  | { status: 'unreadable'; site: LinkSite }
  | { status: 'not_food' }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'failed' };

const isScope = (x: unknown): x is AiLimitScope => isAiLimitScope(x);

/** Reads a link, a pasted caption, or both (a link and the caption that came with it). */
export async function grabRecipe(input: { url?: string | null; text?: string | null }): Promise<GrabResult> {
  const body: Record<string, string> = { tz: deviceTimeZone(), lang: currentLanguage() };
  if (input.url) body.url = input.url;
  if (input.text) body.text = input.text;
  let result: GrabResult = { status: 'failed' };
  try {
    const { data, error } = await getSupabase().functions.invoke('recipe-link', { timeout: AI_WAIT_MS['recipe-link'], body });
    if (!error && data && typeof data === 'object') {
      if (data.status === 'ok') {
        const recipe = parseLinkRecipe(data.recipe);
        if (recipe) result = { status: 'ok', recipe, limit: isScope(data.limit) ? data.limit : null };
      } else if (data.status === 'unreadable') {
        result = { status: 'unreadable', site: (LINK_SITES as readonly unknown[]).includes(data.site) ? (data.site as LinkSite) : 'web' };
      } else if (data.status === 'not_food') {
        result = { status: 'not_food' };
      } else if (data.status === 'limit' && isScope(data.scope)) {
        result = { status: 'limit', scope: data.scope };
      }
    }
  } catch {
    // Offline or the function isn't there: "Couldn't grab it right now".
  }
  track('recipe_link_read', {
    status: result.status,
    via: input.url ? (input.text ? 'both' : 'link') : 'text',
    site: result.status === 'ok' ? (result.recipe.source?.site ?? 'text') : result.status === 'unreadable' ? result.site : null,
    found: result.status === 'ok' ? result.recipe.found : null,
    powerUps: result.status === 'ok' ? result.recipe.powerUps.length : 0,
  });
  return result;
}

/** The recipe with the chosen power-ups in. */
export function powered(recipe: LinkRecipe, on: readonly string[]): PoweredRecipe {
  return withPowerUps(recipe, on, copy.grab.powerUpStep);
}

/** The recipe as Chef mode and the Cookbook keep it (numbers for one serving). */
export function toChefRecipe(recipe: LinkRecipe, on: readonly string[]): ChefRecipe {
  const r = powered(recipe, on);
  return {
    name: r.name,
    proteinG: r.proteinG,
    calories: r.calories,
    minutes: r.minutes,
    ingredients: r.lines.map((l) => l.text),
    steps: r.steps,
    servings: r.servings,
    source: recipe.source,
  };
}

function logServing(chef: ChefRecipe) {
  logMeal({
    foodName: chef.name,
    portion: copy.cook.portion,
    servings: 1,
    caloriesPerServing: chef.calories,
    proteinGPerServing: chef.proteinG,
    isEstimate: true,
    source: 'idea',
    ingredients: chef.ingredients,
  });
}

export function saveGrabbed(recipe: LinkRecipe, on: readonly string[]): void {
  setRecipeSaved(toChefRecipe(recipe, on), true);
  track('recipe_link_saved', { site: recipe.source?.site ?? 'text', powerUps: on.length });
}

/** Chef mode; "I made it" logs a serving (and Chef mode adds it to the Cookbook's cooks). */
export function cookGrabbed(recipe: LinkRecipe, on: readonly string[]): void {
  const chef = toChefRecipe(recipe, on);
  startChef({
    recipe: chef,
    onMade: () => {
      logServing(chef);
      track('recipe_link_cooked', { site: recipe.source?.site ?? 'text', powerUps: on.length });
    },
    homeAfter: true,
  });
}

export function logGrabbed(recipe: LinkRecipe, on: readonly string[]): void {
  logServing(toChefRecipe(recipe, on));
}

export function shopGrabbed(recipe: LinkRecipe, on: readonly string[]): Promise<number> {
  const r = powered(recipe, on);
  return addToShoppingList(
    r.lines.map((l) => l.text),
    r.name,
    'link',
  );
}

/** Opens the original post or page (in its app when it has one). Only public web links. */
export function openOriginal(url: string): void {
  if (isOpenableLink(url)) void Linking.openURL(url).catch(() => {});
}
