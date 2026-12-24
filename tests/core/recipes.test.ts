import { MEAL_KINDS } from '@core/aiSchemas.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { RECIPES, recipesFor, startIndex } from '@core/recipes.ts';

const ALL = [...RECIPES, ...FAMILY_DINNERS];

const BANNED = /\b(left|remaining|budgets?|goals?|guilt-free|cheat|bad food)\b/i;

describe('Cook this recipes', () => {
  it('has at least 6 for every meal, each with its own key', () => {
    for (const meal of MEAL_KINDS) expect(recipesFor(meal).length).toBeGreaterThanOrEqual(6);
    expect(new Set(ALL.map((r) => r.key)).size).toBe(ALL.length);
  });

  it('is complete and believable: ingredients, steps, and protein the calories can hold', () => {
    for (const r of ALL) {
      expect(r.ingredients.length).toBeGreaterThanOrEqual(2);
      expect(r.steps.length).toBeGreaterThanOrEqual(2);
      expect(r.minutes).toBeGreaterThan(0);
      expect(r.calories).toBeGreaterThanOrEqual(100);
      expect(r.calories).toBeLessThanOrEqual(800);
      expect(r.proteinG).toBeGreaterThanOrEqual(15);
      expect(r.proteinG * 4).toBeLessThanOrEqual(r.calories * 1.1);
    }
  });

  it('never uses the banned words', () => {
    for (const r of ALL) expect([r.name, r.hook, ...r.ingredients, ...r.steps].join(' ')).not.toMatch(BANNED);
  });

  it('starts on a different recipe each day, the same all day', () => {
    expect(startIndex('lunch', '2026-11-30')).toBe(startIndex('lunch', '2026-11-30'));
    const firsts = new Set(['2026-11-30', '2026-12-01', '2026-12-02'].map((d) => startIndex('lunch', d)));
    expect(firsts.size).toBe(3);
  });
});
