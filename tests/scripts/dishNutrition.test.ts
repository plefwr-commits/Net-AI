// What a dish brings is worked out from the USDA's figures. Here: that the sum is
// right, that every ingredient in every dish has a weight, and that the file the
// app reads covers every dish and agrees with what the app already said by hand.

import { DISH_BRINGS } from '@core/dishNutrition.ts';
import { dishNutrients, MINERALS, PLENTY_MG } from '@core/nutrients.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { HOUSE_DISHES, recipeEnglish } from '@core/recipes.ts';

import { fdcId, PARTS, PLAIN } from '../../scripts/foods/dishParts.ts';
import { bringsFile, fromParts } from '../../scripts/foods/dishes.ts';

const ALL = [...HOUSE_DISHES, ...FAMILY_DINNERS];

describe('what a dish brings', () => {
  it('adds up its ingredients by weight, and says which one it does not know', () => {
    const egg = fdcId('egg')!;
    const milk = fdcId('milk')!;
    const foods = new Map([
      [egg, { kcal: 143, proteinG: 12.6, ironMg: 1.75, cholineMg: 294, folateMcg: 47, dhaG: 0.058 }],
      [milk, { kcal: 61, proteinG: 3.2, calciumMg: 113 }],
    ]);
    const b = fromParts(['2 eggs', '1 cup milk'], foods);
    expect([b.kcal, b.cholineMg, b.calciumMg, b.omega3Mg].map(Math.round)).toEqual([292, 294, 276, 58]);
    expect(b.fiberG).toBe(0);
    expect(() => fromParts(['1 cup moon dust'], foods)).toThrow('No weights for "1 cup moon dust"');
    expect(() => fromParts(['1 egg'], new Map())).toThrow('No USDA food for "egg"');
    expect(bringsFile([['two-eggs', b]])).toContain("'two-eggs': { iron: 1.8, calcium: 276, folate: 47, choline: 294, fiber: 0, omega3: 58 },");
  });

  it('knows the weight of everything in every dish, and keeps no line nothing uses', () => {
    const lines = new Set(ALL.flatMap((r) => r.ingredients));
    expect([...lines].filter((l) => !(l in PARTS))).toEqual([]);
    expect(Object.keys(PARTS).filter((l) => !lines.has(l))).toEqual([]);
    for (const parts of Object.values(PARTS)) for (const [food, grams] of parts) expect([food, grams > 0 && grams < 500, fdcId(food) !== null || food in PLAIN]).toEqual([food, true, true]);
  });

  it('covers every dish with believable amounts', () => {
    expect(Object.keys(DISH_BRINGS).sort()).toEqual(ALL.map((r) => r.key).sort());
    for (const [key, b] of Object.entries(DISH_BRINGS)) {
      expect([key, b.iron >= 0 && b.iron < 25, b.calcium < 1300, b.folate < 900, b.choline < 700, b.fiber < 35]).toEqual([key, true, true, true, true, true]);
      const fishy = /salmon|sardine|tuna|cod|shrimp/i.test(recipeEnglish(ALL.find((r) => r.key === key)!));
      // Eggs and chicken bring a little too.
      if (!fishy) expect([key, b.omega3 < 150]).toEqual([key, true]);
    }
  });

  it('never tags a dish with iron or calcium it does not have', () => {
    for (const r of ALL) for (const m of MINERALS) if (dishNutrients(r.key).includes(m)) expect([r.key, m, DISH_BRINGS[r.key][m] >= PLENTY_MG[m] * 0.6]).toEqual([r.key, m, true]);
  });
});
