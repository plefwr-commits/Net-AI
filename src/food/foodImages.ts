// AI pictures of the food on the phone (Stage 16). A dish's picture lives at a
// public address made from its name, so the phone loads it directly; only when
// it isn't there yet does it ask the food-image Edge Function to draw it (once
// per dish per app run, however many places show it).

import { cleanDishName, foodImageSlug, foodImageUrl } from '@core/foodImage.ts';

import { config } from '@/config.ts';
import { getSupabase } from '@/lib/supabase.ts';

export type FoodImageAnswer = 'ok' | 'unavailable' | 'limit';

/** The picture's public address, or null (no backend set up, or not a dish name). */
export function foodImageUri(name: string): string | null {
  const clean = cleanDishName(name);
  const slug = clean ? foodImageSlug(clean) : null;
  if (!slug || !config.supabaseUrl) return null;
  return foodImageUrl(config.supabaseUrl, slug);
}

const asked = new Map<string, Promise<FoodImageAnswer>>();

/** Asks for the dish to be drawn (deduplicated per dish). */
export function requestFoodImage(name: string): Promise<FoodImageAnswer> {
  const clean = cleanDishName(name);
  const slug = clean ? foodImageSlug(clean) : null;
  if (!clean || !slug) return Promise.resolve('unavailable');
  const known = asked.get(slug);
  if (known) return known;
  const ask = getSupabase()
    .functions.invoke('food-image', { body: { name: clean } })
    .then(({ data, error }): FoodImageAnswer => {
      if (error || !data) return 'unavailable';
      return data.status === 'ok' ? 'ok' : data.status === 'limit' ? 'limit' : 'unavailable';
    })
    .catch((): FoodImageAnswer => 'unavailable');
  asked.set(slug, ask);
  return ask;
}

export function resetFoodImagesForTests(): void {
  asked.clear();
}
