import { CRAVINGS, suitableFlips } from '@core/flips.ts';
import { checkinStreak } from '@core/dayCheckin.ts';
import { cleanPractices, eatingPromptLines, suitsPractices } from '@core/personal.ts';
import { recipesFor } from '@core/recipes.ts';

describe('ways of eating (Stage 24)', () => {
  it('keeps only known practices', () => {
    expect(cleanPractices(['halal', 'kosher', 'carnivore', 3])).toEqual(['kosher', 'halal']);
    expect(cleanPractices('kosher')).toEqual([]);
  });

  it('reads dishes for kosher, halal, keto, low carb, paleo and meats skipped', () => {
    const fits = (name: string, ingredients: string[], ...p: Parameters<typeof suitsPractices>[2]) => suitsPractices(name, ingredients, p);
    expect(fits('Bacon egg cups', ['3 eggs', '2 slices bacon'], 'kosher')).toBe(false);
    expect(fits('Shrimp tacos', ['150 g shrimp'], 'kosher')).toBe(false);
    expect(fits('Chicken parmesan', ['150 g chicken', '30 g mozzarella'], 'kosher')).toBe(false); // meat with dairy
    expect(fits('Greek yogurt bowl', ['1 cup Greek yogurt', 'berries'], 'kosher')).toBe(true);
    expect(fits('Salmon and rice', ['150 g salmon', '1 cup rice'], 'kosher', 'halal')).toBe(true);
    expect(fits('Wine-braised beef', ['200 g beef', '1/2 cup red wine'], 'halal')).toBe(false);
    expect(fits('Steak and eggs', ['200 g steak', '2 eggs'], 'keto')).toBe(true);
    expect(fits('Chicken rice bowl', ['150 g chicken', '1 cup rice'], 'keto')).toBe(false);
    expect(fits('Chicken salad', ['150 g chicken', '1 tbsp honey mustard'], 'low_carb')).toBe(true);
    expect(fits('Turkey wrap', ['1 tortilla', '100 g turkey'], 'low_carb')).toBe(false);
    expect(fits('Tofu scramble', ['200 g tofu'], 'paleo')).toBe(false);
    expect(fits('Beef burger', ['150 g beef'], 'no_beef')).toBe(false);
    expect(fits('Lamb kofta', ['150 g lamb'], 'no_red_meat')).toBe(false);
    expect(fits('Anything', ['ham'], 'mediterranean')).toBe(true);
    expect(fits('Anything', ['ham'])).toBe(true);
  });

  it('filters built-in recipes and flips, and tells the AI', () => {
    const kosher = recipesFor('breakfast', { diet: 'any', avoid: [], focus: null, practices: ['kosher'] });
    expect(kosher.length).toBeGreaterThan(0);
    expect(kosher.every((r) => suitsPractices(r.name, r.ingredients, ['kosher']))).toBe(true);
    const keto = recipesFor('dinner', { diet: 'any', avoid: [], focus: null, practices: ['keto'] });
    expect(keto.length).toBeLessThan(recipesFor('dinner').length);
    for (const c of CRAVINGS) {
      for (const i of suitableFlips(c, 'any', [], ['halal'])) expect(suitsPractices(c.flips[i].name, c.flips[i].recipe.ingredients, ['halal'])).toBe(true);
    }
    expect(eatingPromptLines({ diet: 'any', avoid: [], practices: ['kosher', 'no_pork'] })).toEqual([
      'They keep kosher: no pork or shellfish, never meat and dairy in the same dish, and kosher meat only.',
      'They never eat pork.',
    ]);
  });
});

describe('check-in streak (Stage 24)', () => {
  it('counts days in a row with a check-in, ending today', () => {
    expect(checkinStreak(['2026-12-03', '2026-12-02', '2026-11-30'], '2026-12-03')).toBe(2);
    expect(checkinStreak(['2026-12-02'], '2026-12-03')).toBe(0);
  });
});
