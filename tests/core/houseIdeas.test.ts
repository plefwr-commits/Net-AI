import { HOUSE_DEAL, type HouseDay, HOUSE_LIGHT_KCAL, houseFit, houseIdeas } from '@core/houseIdeas.ts';
import { MEAL_KINDS } from '@core/aiSchemas.ts';
import { RECIPES, type RecipePrefs } from '@core/recipes.ts';

// What answers "What fits next?" and Meal ideas when Claude can't: the app's own
// recipes, by the same rules.

const ANY: RecipePrefs = { diet: 'any', avoid: [], focus: null };
const day = (over: Partial<HouseDay> = {}): HouseDay => ({ date: '2026-12-22', roomKcal: 1200, atMax: false, hasMax: true, ...over });
const names = (list: { name: string }[]) => list.map((x) => x.name);

describe('the app’s own ideas', () => {
  it('deals five different whole recipes for every meal', () => {
    for (const meal of MEAL_KINDS) {
      const deal = houseIdeas(meal, ANY, day(), 0, '1 serving');
      expect(new Set(names(deal)).size).toBe(HOUSE_DEAL);
      for (const idea of deal) {
        expect(idea.portion).toBe('1 serving');
        expect(idea.ingredients.length).toBeGreaterThan(1);
        expect(idea.steps.length).toBeGreaterThan(1);
        expect(RECIPES.find((r) => r.name === idea.name)?.meal).toBe(meal);
      }
    }
  });

  it('deals five others the next time, and starts somewhere else tomorrow', () => {
    const first = names(houseIdeas('lunch', ANY, day(), 0, 'x'));
    const next = names(houseIdeas('lunch', ANY, day(), 1, 'x'));
    expect(next.filter((n) => first.includes(n))).toEqual([]);
    expect(names(houseIdeas('lunch', ANY, day({ date: '2026-12-23' }), 0, 'x'))[0]).not.toBe(first[0]);
    expect(names(houseIdeas('lunch', ANY, day(), 0, 'x'))).toEqual(first);
  });

  it('fits the room there is', () => {
    for (const meal of MEAL_KINDS) {
      for (const idea of houseIdeas(meal, ANY, day({ roomKcal: 460 }), 0, 'x')) expect(idea.calories).toBeLessThanOrEqual(485);
    }
    // No dinner is this small, so light protein answers instead.
    for (const idea of houseIdeas('dinner', ANY, day({ roomKcal: 320 }), 0, 'x')) expect(idea.calories).toBeLessThanOrEqual(HOUSE_LIGHT_KCAL);
  });

  it('goes light and protein-rich at the max, and has no ceiling when the plan is a target to reach', () => {
    const light = houseIdeas('dinner', ANY, day({ roomKcal: 0, atMax: true }), 0, 'x');
    expect(light).toHaveLength(HOUSE_DEAL);
    for (const idea of light) {
      expect(idea.calories).toBeLessThanOrEqual(HOUSE_LIGHT_KCAL);
      expect(idea.protein_g).toBeGreaterThanOrEqual(15);
    }
    const target = houseIdeas('dinner', ANY, day({ roomKcal: 100, hasMax: false }), 0, 'x');
    expect(target.some((i) => i.calories > 400)).toBe(true);
  });

  it('keeps to how someone eats, always', () => {
    const vegan: RecipePrefs = { diet: 'vegan', avoid: ['nuts'], focus: 'strength', leaveOut: ['tofu'] };
    for (const meal of MEAL_KINDS) {
      for (const turn of [0, 1, 2, 3]) {
        for (const room of [0, 300, 1200]) {
          for (const idea of houseIdeas(meal, vegan, day({ roomKcal: room, atMax: room === 0 }), turn, 'x')) {
            const r = RECIPES.find((x) => x.name === idea.name)!;
            expect(r.diet).toBe('vegan');
            expect(r.contains).not.toContain('nuts');
            expect(`${r.name} ${r.ingredients.join(' ')}`.toLowerCase()).not.toContain('tofu');
          }
        }
      }
    }
  });

  it('picks one dish for What fits next, a different one each time it is asked', () => {
    const one = houseFit('lunch', ANY, day(), 0, '1 serving');
    expect(one).toMatchObject({ kind: 'meal', portion: '1 serving' });
    expect(one!.protein_g).toBeGreaterThanOrEqual(30);
    expect(houseFit('lunch', ANY, day(), 1, '1 serving')!.name).not.toBe(one!.name);
    expect(houseFit('dinner', ANY, day({ roomKcal: 0, atMax: true }), 0, 'x')!.kind).toBe('snack');
  });

  it('has nothing to say only when no recipe suits', () => {
    const none: RecipePrefs = { diet: 'any', avoid: [], focus: null, leaveOut: RECIPES.flatMap((r) => r.name.split(' ')).filter((w) => w.length > 2) };
    expect(houseIdeas('lunch', none, day(), 0, 'x')).toEqual([]);
    expect(houseFit('lunch', none, day(), 0, 'x')).toBeNull();
  });
});
