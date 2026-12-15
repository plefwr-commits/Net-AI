// Stage 53: Kitchens you love. A leaning, never a rule: loved kitchens put
// their recipes, craving flips and eating-out places first, and the AI hears
// about them, but nothing is ever left off the menu because of them.

import fs from 'node:fs';
import path from 'node:path';

import { CRAVINGS, cravingsInOrder } from '@core/flips.ts';
import { CUISINE_KITCHENS, CUISINES, cuisinesInOrder } from '@core/eatingOut.ts';
import { cleanKitchens, isKitchen, kitchenPromptLine, KITCHENS, lovedFirst } from '@core/kitchens.ts';
import { eatingPromptLines } from '@core/personal.ts';
import { pickReason, RECIPES, recipesFor, startIndex } from '@core/recipes.ts';

import { copy } from '@/copy/en-US.ts';
import { spanishCopy } from '@/copy/es/es-US.ts';
import { kitchenList } from '@/profile/kitchens.ts';

describe('the kitchens', () => {
  it('cleans what is stored: known ones only, each once, in the list order', () => {
    expect(cleanKitchens(['korean', 'mexican', 'korean', 'martian', 3])).toEqual(['mexican', 'korean']);
    expect(cleanKitchens('mexican')).toEqual([]);
    expect(cleanKitchens(null)).toEqual([]);
    expect(isKitchen('southeast_asian')).toBe(true);
    expect(isKitchen('thai')).toBe(false);
  });

  it('match the database check, so a pick always saves', () => {
    const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/20270106000300_stage53_kitchens.sql'), 'utf8');
    const listed = [...sql.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(listed).toEqual([...KITCHENS]);
  });

  it('each has a name and three dishes, in English and Spanish', () => {
    for (const k of KITCHENS) {
      expect(copy.kitchens.names[k]).toBeTruthy();
      expect(spanishCopy.kitchens.names[k]).toBeTruthy();
      expect(copy.kitchens.dishes[k].split(', ')).toHaveLength(3);
      expect(spanishCopy.kitchens.dishes[k].split(', ')).toHaveLength(3);
    }
  });
});

describe('what the AI hears', () => {
  it('says nothing when none are picked', () => {
    expect(kitchenPromptLine([])).toBeNull();
    expect(kitchenPromptLine(undefined)).toBeNull();
    expect(eatingPromptLines({ diet: 'any', avoid: [] })).toEqual([]);
  });

  it('names the loved kitchens as a leaning, after the rules it must keep', () => {
    const lines = eatingPromptLines({ diet: 'vegetarian', avoid: ['nuts'], practices: ['halal'], kitchens: ['korean', 'mexican'] });
    const line = lines.find((l) => l.startsWith('Kitchens they love'));
    expect(line).toBe(
      'Kitchens they love: Mexican; Korean. Lean toward dishes from these kitchens, made to fit everything above, and mix in other food now and then.',
    );
    // The diet, what they avoid and their practices still come first.
    expect(lines.indexOf(line!)).toBeGreaterThan(lines.findIndex((l) => l.startsWith('They eat vegetarian')));
    expect(lines.indexOf(line!)).toBeGreaterThan(lines.findIndex((l) => l.startsWith('They eat halal')));
    expect(kitchenPromptLine(['southeast_asian', 'italian', 'indian'])).toContain('Italian; Indian and South Asian; Southeast Asian (Thai, Vietnamese, Filipino).');
  });
});

describe('loved kitchens first', () => {
  it('keeps the order inside each group', () => {
    const items = [
      { n: 1, k: [] },
      { n: 2, k: ['italian'] },
      { n: 3, k: ['korean'] },
      { n: 4, k: ['italian', 'korean'] },
      { n: 5, k: ['mexican'] },
    ] as const;
    expect(lovedFirst(items, (i) => i.k, ['korean']).map((i) => i.n)).toEqual([3, 4, 1, 2, 5]);
    expect(lovedFirst(items, (i) => i.k, []).map((i) => i.n)).toEqual([1, 2, 3, 4, 5]);
  });

  it('puts the recipes from a loved kitchen first, and never drops any', () => {
    const plain = recipesFor('dinner');
    const loved = recipesFor('dinner', { diet: 'any', avoid: [], focus: null, kitchens: ['italian'] });
    expect(loved).toHaveLength(plain.length);
    expect(new Set(loved.map((r) => r.key))).toEqual(new Set(plain.map((r) => r.key)));
    const italian = loved.filter((r) => r.kitchens?.includes('italian'));
    expect(italian.length).toBeGreaterThan(0);
    expect(loved.slice(0, italian.length)).toEqual(italian);
  });

  it('still follows the eating style first', () => {
    const vegan = recipesFor('dinner', { diet: 'vegan', avoid: [], focus: null, kitchens: ['italian', 'chinese'] });
    expect(vegan.every((r) => r.diet === 'vegan')).toBe(true);
  });

  it("picks today's first recipe from a loved kitchen, and says why", () => {
    const prefs = { diet: 'any', avoid: [], focus: null, kitchens: ['mexican'] } as const;
    for (const day of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']) {
      const first = recipesFor('lunch', prefs)[startIndex('lunch', day, prefs)];
      expect(first.kitchens).toContain('mexican');
      expect(pickReason(first, prefs)).toEqual({ kind: 'kitchen', kitchen: 'mexican' });
    }
    expect(copy.cook.reason({ kind: 'kitchen', kitchen: 'mexican' })).toBe('From a kitchen you love: Mexican');
    expect(spanishCopy.cook.reason({ kind: 'kitchen', kitchen: 'mexican' })).toBe('De una cocina que te encanta: Mexicana');
  });

  it('every built-in recipe kitchen is a real one', () => {
    for (const r of RECIPES) for (const k of r.kitchens ?? []) expect(isKitchen(k)).toBe(true);
    for (const c of CRAVINGS) for (const k of c.kitchens ?? []) expect(isKitchen(k)).toBe(true);
  });

  it('gives every kitchen dishes of its own, so loving one always changes the menu (Stage 53 part 3)', () => {
    for (const k of KITCHENS) expect({ k, recipes: RECIPES.filter((r) => r.kitchens?.includes(k)).length >= 2 }).toEqual({ k, recipes: true });
    // Cravings and places from around the world, not just American ones.
    expect(CRAVINGS.filter((c) => !(c.kitchens ?? []).every((k) => k === 'american')).length).toBeGreaterThanOrEqual(9);
    expect(CUISINES.filter((c) => CUISINE_KITCHENS[c].some((k) => k !== 'american')).length).toBeGreaterThanOrEqual(12);
  });

  it('orders the craving tiles and the eating-out places by loved kitchens', () => {
    expect(cravingsInOrder([]).map((c) => c.key)).toEqual(CRAVINGS.map((c) => c.key));
    expect(cravingsInOrder(['mexican'])[0].kitchens).toContain('mexican');
    expect(cravingsInOrder(['mexican'])).toHaveLength(CRAVINGS.length);
    expect(cuisinesInOrder([])).toEqual([...CUISINES]);
    const thaiFirst = cuisinesInOrder(['southeast_asian', 'indian']);
    expect(thaiFirst.slice(0, 3)).toEqual(['indian', 'thai', 'vietnamese']);
    expect(thaiFirst).toHaveLength(CUISINES.length);
    for (const c of CUISINES) for (const k of CUISINE_KITCHENS[c]) expect(isKitchen(k)).toBe(true);
  });
});

describe('the kitchen list in words', () => {
  it('reads naturally in English', () => {
    expect(kitchenList([])).toBe('');
    expect(kitchenList(['korean'])).toBe('Korean');
    expect(kitchenList(['mexican', 'korean'])).toBe('Mexican and Korean');
    expect(kitchenList(['mexican', 'italian', 'korean'])).toBe('Mexican, Italian and Korean');
  });

  it('turns "y" into "e" before an "i" sound in Spanish', () => {
    expect(spanishCopy.kitchens.andLast('Italiana')).toBe(' e Italiana');
    expect(spanishCopy.kitchens.andLast('India')).toBe(' e India');
    expect(spanishCopy.kitchens.andLast('Coreana')).toBe(' y Coreana');
  });
});
