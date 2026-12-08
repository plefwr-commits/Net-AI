// Your cookbook (Stage 17): every recipe saved with the heart or cooked in Chef
// mode, kept with the recipe itself so it can be cooked again. Changes go
// through the outbox like meals (they show at once and save in the
// background); the server's copy arrives with Home's request.

import { randomUUID } from 'expo-crypto';

import { foodImageSlug } from '@core/foodImage.ts';
import { type CookbookEntry, type CookbookRecipe, emptyServerSnapshot, fitCookbookRecipe, mergeLocal } from '@core/homeSnapshot.ts';

import type { ChefRecipe } from '@/cook/chefSession.ts';
import { useHomeData } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox, useOutboxOps } from '@/offline/index.ts';

/** A recipe's cookbook name: the same one its picture uses. */
export function cookbookSlug(name: string): string | null {
  return foodImageSlug(name);
}

export function toCookbookRecipe(r: ChefRecipe): CookbookRecipe {
  return fitCookbookRecipe({
    name: r.name.trim().slice(0, 120),
    emoji: r.emoji ?? null,
    proteinG: Math.max(0, Math.round(r.proteinG)),
    calories: Math.max(0, Math.round(r.calories)),
    minutes: r.minutes ?? null,
    ingredients: r.ingredients.slice(0, 20).map((s) => s.slice(0, 160)),
    steps: r.steps.slice(0, 12).map((s) => s.slice(0, 300)),
    ...(r.servings ? { servings: r.servings } : {}),
    ...(r.source ? { source: { site: r.source.site, url: r.source.url.slice(0, 500), author: r.source.author?.slice(0, 60) ?? null } } : {}),
  });
}

/** The heart: saves a recipe to the cookbook, or takes it out of the saved ones. */
export function setRecipeSaved(r: ChefRecipe, saved: boolean): void {
  const slug = cookbookSlug(r.name);
  const outbox = getOutbox();
  if (!slug || !outbox) return;
  outbox.enqueue({ kind: 'cookbook_put', entry: { slug, recipe: toCookbookRecipe(r), saved, at: new Date().toISOString() } });
}

/** A dish cooked in Chef mode. */
export function recordCook(r: ChefRecipe): void {
  const slug = cookbookSlug(r.name);
  const outbox = getOutbox();
  if (!slug || !outbox) return;
  outbox.enqueue({ kind: 'cookbook_cook', cook: { id: randomUUID(), slug, recipe: toCookbookRecipe(r), cookedAt: new Date().toISOString() } });
}

/** The cookbook, with what's still waiting to save. */
export function useCookbook(): CookbookEntry[] {
  const data = useHomeData();
  const ops = useOutboxOps();
  return mergeLocal(data.server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, deviceTimeZone()).cookbook;
}

/** Every dish cooked, over the whole cookbook. */
export function totalCooks(entries: readonly CookbookEntry[]): number {
  return entries.reduce((n, e) => n + e.cooks, 0);
}
