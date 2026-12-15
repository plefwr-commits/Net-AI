// Stage 53 part 3: the world foods and the food list in Spanish. The data is
// checked here; the migration built from it is checked to be up to date, and
// search itself runs in tests/db/stage53.test.ts.

import fs from 'node:fs';

import { COMMON_FOODS } from '../../scripts/foods/usda.ts';
import {
  EVERYDAY_ES,
  fold,
  FOOD_PHRASES_ES,
  FOOD_WORDS_ES,
  MORE_EVERYDAY,
  WORLD_DATA_SOURCE,
  WORLD_FOODS,
  worldFoodsSql,
} from '../../scripts/foods/world.ts';

const MIGRATION = 'supabase/migrations/20270106000200_stage53_world_foods.sql';
const USDA = fs.readFileSync('supabase/migrations/20261201000300_foods_usda.sql', 'utf8');
const usdaIds = new Set([...USDA.matchAll(/^ {2}\((\d+), '/gm)].map((m) => m[1]));

const spanishNames = [...Object.values(EVERYDAY_ES), ...Object.values(MORE_EVERYDAY), ...WORLD_FOODS].map((f) => f.nameEs);
const searchWords = [
  ...Object.values(EVERYDAY_ES).map((f) => f.words),
  ...Object.values(MORE_EVERYDAY).map((f) => f.words),
  ...WORLD_FOODS.map((f) => f.words),
  ...FOOD_WORDS_ES.flatMap(([en, es]) => [en, es]),
  ...FOOD_PHRASES_ES.flatMap(([en, es]) => [en, es]),
];

describe('the world foods migration', () => {
  it('is built from scripts/foods/world.ts (run npx tsx scripts/build-world-foods.ts)', () => {
    expect(fs.readFileSync(MIGRATION, 'utf8')).toBe(worldFoodsSql());
  });
});

describe('everyday foods in Spanish', () => {
  it('names every everyday food in Spanish', () => {
    expect(Object.keys(EVERYDAY_ES).sort()).toEqual(Object.keys(COMMON_FOODS).sort());
  });

  it('moves up foods the USDA list really has, and not the everyday ones twice', () => {
    for (const id of Object.keys(MORE_EVERYDAY)) {
      expect(usdaIds.has(id)).toBe(true);
      expect(COMMON_FOODS[id]).toBeUndefined();
    }
  });
});

describe('world dishes', () => {
  it('have their own ids, clear of the USDA list', () => {
    const ids = WORLD_FOODS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(id).toBeGreaterThanOrEqual(9_100_000);
      expect(usdaIds.has(String(id))).toBe(false);
    }
  });

  it('have believable numbers: protein inside the calories, and real portions', () => {
    for (const food of WORLD_FOODS) {
      expect(food.kcalPer100g).toBeGreaterThan(0);
      expect(food.kcalPer100g).toBeLessThan(900);
      expect(food.proteinGPer100g * 4).toBeLessThanOrEqual(food.kcalPer100g);
      expect(food.portions.length).toBeGreaterThan(0);
      for (const portion of food.portions) expect(portion.grams).toBeGreaterThan(0);
    }
  });

  it('are marked as estimates in the database', () => {
    expect(worldFoodsSql()).toContain(`'${WORLD_DATA_SOURCE}', 0,`);
  });

  it('cover the world, not one kitchen', () => {
    const named = (words: string) => WORLD_FOODS.some((f) => f.words.includes(words));
    for (const dish of ['arepa', 'pozole', 'ceviche', 'feijoada', 'pad thai', 'pho', 'sushi', 'bibimbap', 'adobo', 'dal', 'biryani', 'shawarma', 'injera', 'jollof', 'paella']) {
      expect(named(dish)).toBe(true);
    }
  });
});

describe('search words', () => {
  it('are lowercase and accent-free, since search folds what is typed', () => {
    expect(searchWords.filter((w) => w !== fold(w))).toEqual([]);
  });

  it('keep the Spanish rules: no Spain-only words, no em dashes or emoji', () => {
    const all = [...spanishNames, ...searchWords];
    const spainOnly = /\b(zumos?|patatas?|melocot[oó]n(es)?|jud[ií]as|gambas?)\b/i;
    expect(all.filter((s) => spainOnly.test(s))).toEqual([]);
    expect(all.filter((s) => s.includes('—') || /\p{Extended_Pictographic}/u.test(s))).toEqual([]);
  });
});
