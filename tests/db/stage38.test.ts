// Stage 38 database changes: recipes grabbed from a link keep their creator's
// credit and serving count in the cookbook, and even the longest one fits the
// table's size check. The four new events are allowed.

import type { PGlite } from '@electric-sql/pglite';

import { COOKBOOK_RECIPE_BYTES, type CookbookRecipe, fitCookbookRecipe } from '@core/homeSnapshot.ts';

import { parseSnapshot } from '@/home/parseSnapshot.ts';

import { as, freshDb, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function user(): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  return id;
}

const save = (me: string, slug: string, recipe: CookbookRecipe) =>
  as(db, 'authenticated', me, (tx) =>
    tx.query(`insert into public.cookbook (user_id, slug, recipe, saved, updated_at) values ($1, $2, $3, true, now())`, [me, slug, JSON.stringify(recipe)]),
  );

const tacos: CookbookRecipe = {
  name: 'Crispy chicken tacos',
  emoji: null,
  proteinG: 35,
  calories: 390,
  minutes: 35,
  ingredients: ['1 lb chicken thighs', '8 corn tortillas', '1/2 cup plain Greek yogurt'],
  steps: ['Power-up: Use Greek yogurt in the crema.', 'Season the chicken.', 'Sear 6 minutes a side.'],
  servings: 4,
  source: { site: 'tiktok', url: 'https://www.tiktok.com/@chefmaya/video/7301', author: 'Chef Maya' },
};

describe('grabbed recipes in the cookbook', () => {
  it('come back with Home with their credit and how many they serve', async () => {
    const me = await user();
    await save(me, 'crispy-chicken-tacos', tacos);
    const { rows } = await as(db, 'authenticated', me, (tx) => tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`));
    const back = parseSnapshot(rows[0].s).server.cookbook?.[0].recipe;
    expect(back).toEqual(tacos);
  });

  it('the longest grabbed recipe, in any script, still fits the table', async () => {
    const me = await user();
    // The most the phone keeps: 20 ingredients, 12 steps, a 500-character link.
    const huge: CookbookRecipe = {
      ...tacos,
      name: 'Ñ'.repeat(120),
      ingredients: Array.from({ length: 20 }, () => '½'.repeat(160)),
      steps: Array.from({ length: 12 }, () => 'é'.repeat(300)),
      source: { site: 'web', url: `https://samcooks.com/${'a'.repeat(479)}`, author: 'ü'.repeat(60) },
    };
    await expect(save(me, 'too-big', huge)).rejects.toThrow(/cookbook_recipe_check/);
    const fitted = fitCookbookRecipe(huge);
    expect(new TextEncoder().encode(JSON.stringify(fitted)).length).toBeLessThanOrEqual(COOKBOOK_RECIPE_BYTES);
    expect(fitted.steps.length).toBeGreaterThanOrEqual(1);
    expect(fitted.source).toEqual(huge.source);
    await expect(save(me, 'fits', fitted)).resolves.toBeDefined();
    // A usual recipe is kept whole.
    expect(fitCookbookRecipe(tacos)).toBe(tacos);
  });

  it('allows the recipe link events', async () => {
    const me = await user();
    for (const event of ['recipe_link_opened', 'recipe_link_read', 'recipe_link_saved', 'recipe_link_cooked']) {
      await expect(
        as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event])),
      ).resolves.toBeDefined();
    }
  });
});
