// Draws the picture for a dish, once (Stage 16). The phone first loads the
// dish's picture straight from the public bucket; only when there is none yet
// does it call here. If someone else drew it meanwhile, this just answers with
// its address. A new picture counts toward today's limits (per user and for
// everyone), never toward AI actions. With no image key set, it answers
// "unavailable" and the phone keeps its drawn placeholder.

import { type Caller } from '../_shared/caller.ts';
import { cleanDishName, FOOD_IMAGE_LIMITS, foodImagePath, foodImagePrompt, foodImageSlug } from '../_shared/core/foodImage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';

export interface FoodImageStore {
  exists(path: string): Promise<boolean>;
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  publicUrl(path: string): string;
}

export interface GeneratedImage {
  bytes: Uint8Array;
  contentType: string;
}

export interface FoodImageDeps {
  authenticate(req: Request): Promise<Caller | null>;
  store: FoodImageStore;
  /** Claims one new picture for the user today; false past today's limits. */
  claim(userId: string, day: string, limits: typeof FOOD_IMAGE_LIMITS): Promise<boolean>;
  /** Null when no image model is set up. */
  generate: ((prompt: string) => Promise<GeneratedImage>) | null;
  nowMs: () => number;
}

export async function handleFoodImage(req: Request, deps: FoodImageDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const name = cleanDishName(body.name);
  const slug = name ? foodImageSlug(name) : null;
  if (!name || !slug) return json({ error: 'bad_request' }, 400);
  const path = foodImagePath(slug);

  if (await deps.store.exists(path).catch(() => false)) return json({ status: 'ok', url: deps.store.publicUrl(path), cached: true });
  if (!deps.generate) return json({ status: 'unavailable' });

  const day = new Date(deps.nowMs()).toISOString().slice(0, 10);
  if (!(await deps.claim(caller.userId, day, FOOD_IMAGE_LIMITS).catch(() => false))) return json({ status: 'limit' });

  try {
    const image = await deps.generate(foodImagePrompt(name));
    await deps.store.upload(path, image.bytes, image.contentType);
    return json({ status: 'ok', url: deps.store.publicUrl(path), cached: false });
  } catch {
    return json({ status: 'unavailable' });
  }
}
