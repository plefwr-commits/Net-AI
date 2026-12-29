import { MEAL_KINDS } from '@core/aiSchemas.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { HOUSE_DISHES, RECIPES, recipesFor, startIndex } from '@core/recipes.ts';
import { STAGE_DISHES } from '@core/stageDishes.ts';

const ALL = [...HOUSE_DISHES, ...FAMILY_DINNERS];
/** Her stage's snacks are there for iron, calcium or fiber; protein can come with the meals. */
const leastProtein = (key: string, meal: string) => (meal === 'snack' && STAGE_DISHES.some((r) => r.key === key) ? 8 : 15);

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
      expect([r.key, r.proteinG >= leastProtein(r.key, r.meal)]).toEqual([r.key, true]);
      expect(r.proteinG * 4).toBeLessThanOrEqual(r.calories * 1.1);
    }
  });

  it('never uses the banned words', () => {
    for (const r of ALL) expect([r.name, r.hook, ...r.ingredients, ...r.steps].join(' ')).not.toMatch(BANNED);
  });

  it('keeps the dishes for her stage out of everyone else\'s picks', () => {
    const stage = new Set(STAGE_DISHES.map((r) => r.key));
    for (const meal of MEAL_KINDS) {
      expect(recipesFor(meal).filter((r) => stage.has(r.key))).toEqual([]);
      expect(recipesFor(meal, { diet: 'any', avoid: [], focus: null, hers: true }).some((r) => stage.has(r.key))).toBe(true);
    }
    expect(RECIPES.some((r) => stage.has(r.key))).toBe(false);
  });

  it('starts on a different recipe each day, the same all day', () => {
    expect(startIndex('lunch', '2026-11-30')).toBe(startIndex('lunch', '2026-11-30'));
    const firsts = new Set(['2026-11-30', '2026-12-01', '2026-12-02'].map((d) => startIndex('lunch', d)));
    expect(firsts.size).toBe(3);
  });
});
