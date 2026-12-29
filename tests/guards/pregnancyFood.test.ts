// Better help 3: nothing the app suggests while pregnant may be raw, rare, cold
// from the deli or one of the other foods the food check says to leave out. The
// lists of dishes to leave out are picked by hand, so this reads every built-in
// dish again: a new recipe with raw fish in it can't get past here.

import type { MealKind } from '@core/aiSchemas.ts';
import { BOOSTS } from '@core/coachMoves.ts';
import { english, setContentLanguage } from '@core/contentLanguage.ts';
import { CUISINES, EATING_OUT_GUIDE, guidePicks, NOT_EXPECTING_OUT, NOT_EXPECTING_UPS } from '@core/eatingOut.ts';
import { CRAVINGS, NOT_EXPECTING_FLIPS, suitableFlips } from '@core/flips.ts';
import { mineralFoodsToAdd, NUTRIENT_FOODS } from '@core/nutrients.ts';
import { DIETS } from '@core/personal.ts';
import { EASY_ADDS, easyAddsFor, gardenFor, PLANTS, plantsAvoided } from '@core/plants.ts';
import { proteinShelf } from '@core/proteinValue.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { HOUSE_DISHES, NOT_EXPECTING, RECIPES, recipesFor } from '@core/recipes.ts';
import { findSafeFoods, riskyWhilePregnant, SAFE_FOODS, SAFE_GROUPS, VERDICTS } from '@core/safeFoods.ts';

import { copy } from '@/copy/en-US.ts';
import { safeFoodCopyEs } from '@/copy/es/safeFoodCopy.ts';

const MEALS: MealKind[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const words = (dish: { name: string; ingredients: readonly string[]; steps: readonly string[] }) => [dish.name, ...dish.ingredients, ...dish.steps].join('. ');
/** Sprouts are fine cooked until they steam, and these flips say so. */
const COOKED_SPROUTS = /until the sprouts are steaming hot/;
const risky = (text: string) => riskyWhilePregnant(COOKED_SPROUTS.test(text) ? text.replace(/(bean )?sprouts/gi, '') : text);

describe('nothing risky is suggested while pregnant', () => {
  afterEach(() => setContentLanguage('en'));

  it('recipes', () => {
    const found = [...HOUSE_DISHES, ...FAMILY_DINNERS].filter((r) => risky(words(english(r)))).map((r) => r.key);
    expect(found.filter((key) => !NOT_EXPECTING.has(key))).toEqual([]);
    const keys = new Set(RECIPES.map((r) => r.key));
    expect([...NOT_EXPECTING].filter((key) => !keys.has(key))).toEqual([]);
    for (const meal of MEALS) for (const diet of DIETS) for (const hers of [false, true]) expect(recipesFor(meal, { diet, avoid: [], focus: null, expecting: true, hers }).filter((r) => NOT_EXPECTING.has(r.key) || risky(words(english(r))))).toEqual([]);
  });

  it('Craving Flips, with something to flip to for every craving', () => {
    for (const craving of CRAVINGS) {
      const open = suitableFlips(craving, 'any', [], [], true);
      expect([craving.key, open.length > 0]).toEqual([craving.key, true]);
      for (const i of open) {
        const flip = english(craving.flips[i]);
        expect([craving.key, i, risky(words({ name: flip.name, ...flip.recipe }))]).toEqual([craving.key, i, false]);
      }
    }
    for (const key of Object.keys(NOT_EXPECTING_FLIPS)) expect(CRAVINGS.some((c) => c.key === key)).toBe(true);
  });

  it('orders and power-ups when eating out, with at least two for every kind of place', () => {
    const written = EATING_OUT_GUIDE.flatMap((g) => g.picks);
    for (const key of NOT_EXPECTING_OUT) expect([key, written.some((p) => p.key === key)]).toEqual([key, true]);
    for (const key of NOT_EXPECTING_UPS) expect([key, written.some((p) => p.powerUps.some((u) => u.key === key))]).toEqual([key, true]);
    for (const cuisine of CUISINES) {
      const picks = guidePicks(cuisine, { diet: 'any', avoid: [], expecting: true });
      expect([cuisine, picks.length >= 2]).toEqual([cuisine, true]);
      for (const pick of picks) {
        const full = written.find((p) => p.key === pick.key)!;
        expect([pick.key, risky([english(full).name, english(full).why, ...full.has].join('. '))]).toEqual([pick.key, false]);
        for (const up of pick.powerUps) expect([pick.key, up.key, NOT_EXPECTING_UPS.has(up.key) || risky(english(full.powerUps.find((u) => u.key === up.key)!).name)]).toEqual([pick.key, up.key, false]);
      }
    }
  });

  it('protein to buy, iron and calcium foods, and plants to add', () => {
    const prefs = { diet: 'any' as const, avoid: [], focus: null, expecting: true };
    expect(proteinShelf(prefs).map((f) => f.key)).not.toContain('deli_turkey');
    expect(proteinShelf({ ...prefs, expecting: false }).map((f) => f.key)).toContain('deli_turkey');
    for (const mineral of ['iron', 'calcium'] as const) {
      const foods = mineralFoodsToAdd(mineral, [], prefs, 0, 99);
      expect(foods.length).toBeGreaterThan(5);
      for (const f of foods) expect([f.key, riskyWhilePregnant(f.en)]).toEqual([f.key, false]);
    }
    // Every plant that's suggested is one the food check says yes to.
    const empty = gardenFor('2026-12-21', '2026-12-23', []);
    for (const add of easyAddsFor(empty, plantsAvoided([], true), 0, 99)) {
      const { foods, how } = findSafeFoods(english(add).shop);
      expect([add.key, how, foods[0]?.pregnant === 'yes' || foods[0]?.pregnant === 'care']).toEqual([add.key, 'sure', true]);
    }
    expect(easyAddsFor(empty, plantsAvoided([], true), 0, 99).map((a) => a.key)).not.toContain('flax');
    expect(easyAddsFor(empty, plantsAvoided([]), 0, 99).map((a) => a.key)).toContain('flax');
  });

  it('a dish it does suggest is one the food check would not refuse, in either language', () => {
    for (const language of ['en', 'es'] as const) {
      setContentLanguage(language);
      for (const meal of MEALS) {
        for (const r of recipesFor(meal, { diet: 'any', avoid: [], focus: null, expecting: true })) {
          const { foods, how } = findSafeFoods(r.name);
          expect([language, r.name, how === 'sure' && foods[0].pregnant === 'no']).toEqual([language, r.name, false]);
        }
      }
    }
  });
});

describe('the food check knows the food the app names itself', () => {
  afterEach(() => setContentLanguage('en'));

  it.each(['en', 'es'] as const)('plants, iron and calcium foods, and quick protein (%s)', (language) => {
    setContentLanguage(language);
    const named = [...EASY_ADDS.map((a) => a.shop), ...[...PLANTS.values()].map((p) => p.name), ...BOOSTS.map((b) => b.name), ...NUTRIENT_FOODS.map((f) => f[language])];
    const missing = named.filter((name) => {
      const { foods, how } = findSafeFoods(name);
      return foods.length === 0 || how === 'guess';
    });
    expect(missing).toEqual([]);
  });
});

describe('the words for the food check', () => {
  const books = { en: copy.safeFood, es: safeFoodCopyEs };

  it.each(['en', 'es'] as const)('every food has its name and both answers (%s)', (language) => {
    const t = books[language];
    expect(Object.keys(t.foods).sort()).toEqual(SAFE_FOODS.map((f) => f.key).sort());
    const names = new Set<string>();
    for (const f of SAFE_FOODS) {
      const w = t.foods[f.key];
      for (const line of [w.name, w.pregnant, w.feeding]) expect([f.key, line.trim().length > 2]).toEqual([f.key, true]);
      expect(names.has(w.name)).toBe(false);
      names.add(w.name);
    }
    for (const v of VERDICTS) expect(t.verdicts[v]).toBeTruthy();
    for (const g of SAFE_GROUPS) expect(t.groups[g]).toBeTruthy();
  });

  it('a food to leave out says what to have instead or why, in more than a few words', () => {
    for (const t of Object.values(books)) for (const f of SAFE_FOODS) if (f.pregnant === 'no') expect([f.key, t.foods[f.key].pregnant.split(' ').length >= 6]).toEqual([f.key, true]);
  });
});
