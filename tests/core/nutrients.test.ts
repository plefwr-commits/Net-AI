import { calciumAmount, DISHES_WITH_MINERALS, dishNutrients, ironAmount, mineralFoodsToAdd, NUTRIENT_FOODS, nutrientFoodsIn, nutrientWeek, shortOn } from '@core/nutrients.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { HOUSE_DISHES, recipeEnglish } from '@core/recipes.ts';
import { suitsDiet } from '@core/personal.ts';

const keys = (text: string) => nutrientFoodsIn(text).map((f) => f.key);

describe('iron, calcium and fiber (Women part 1)', () => {
  it('gives the official daily amounts', () => {
    const woman = { sex: 'female' as const, pregnantOrBreastfeeding: false };
    expect(ironAmount({ ...woman, age: 30 })).toEqual({ min: 18, max: 18 });
    expect(ironAmount({ ...woman, age: 50 })).toEqual({ min: 18, max: 18 });
    expect(ironAmount({ ...woman, age: 51 })).toEqual({ min: 8, max: 8 });
    expect(ironAmount({ ...woman, age: 18 })).toEqual({ min: 15, max: 15 });
    expect(ironAmount({ ...woman, age: 30, pregnantOrBreastfeeding: true })).toEqual({ min: 9, max: 27 });
    expect(ironAmount({ sex: 'male', age: 30, pregnantOrBreastfeeding: false })).toEqual({ min: 8, max: 8 });
    expect(ironAmount({ sex: 'prefer_not_to_say', age: 30, pregnantOrBreastfeeding: false })).toEqual({ min: 8, max: 18 });
    expect([18, 30, 51, 71].map((age) => calciumAmount({ sex: 'female', age }).max)).toEqual([1300, 1000, 1200, 1200]);
    expect([30, 51, 71].map((age) => calciumAmount({ sex: 'male', age }).max)).toEqual([1000, 1000, 1200]);
  });

  it('finds rich foods in a meal name, in English and Spanish', () => {
    expect(keys('Beef tacos with cheese')).toEqual(['beef', 'cheese']);
    expect(keys('Tacos de carne asada')).toEqual(['beef']);
    expect(keys('Lentejas con espinacas')).toEqual(['lentils', 'spinach']);
    expect(keys('Greek yogurt with berries')).toEqual(['yogurt']);
    expect(keys('Yogur con fresas')).toEqual(['yogurt']);
    expect(keys('Iced latte')).toEqual(['milk']);
    expect(keys('Huevos con frijoles y queso')).toEqual(['beans', 'cheese']);
    expect(keys('Hígado encebollado')).toEqual(['liver']);
    expect(keys('Tofu stir fry with bok choy')).toEqual(['tofu', 'bok-choy']);
  });

  it('is not fooled by food that only sounds like it', () => {
    expect(keys('Turkey burger')).toEqual([]);
    expect(keys('Veggie burger with cheese')).toEqual(['cheese']);
    expect(keys('Black bean burger')).toEqual(['beans']);
    expect(keys('Green beans')).toEqual([]);
    expect(keys('Coconut milk curry')).toEqual([]);
    expect(keys('Milk chocolate')).toEqual([]);
    expect(keys('Arroz con dulce de leche')).toEqual([]);
    expect(keys('Oat milk latte')).not.toContain('beef');
    expect(keys('Soy milk')).toEqual(['fortified-milk']);
    expect(keys('Chicken and rice')).toEqual([]);
    expect(keys('Hamburguesa de pollo')).toEqual([]);
    expect(keys('Hamburguesa de res')).toEqual(['beef']);
    expect(keys('Hamburguesa')).toEqual(['beef']);
  });

  it('counts days, not milligrams, over the last seven', () => {
    const meals = [
      { date: '2026-12-22', foodName: 'Beef and beans', fiberG: 12 },
      { date: '2026-12-22', foodName: 'Lentil soup', fiberG: 15 },
      { date: '2026-12-20', foodName: 'Lentil soup', fiberG: 14 },
      { date: '2026-12-18', foodName: 'Pizza', fiberG: 4 },
      { date: '2026-12-10', foodName: 'Beef', fiberG: 0 },
    ];
    const week = nutrientWeek(meals, '2026-12-22', 25);
    expect(week.iron.daysHad).toBe(2);
    expect(week.iron.foods.map((f) => f.key)).toEqual(['lentils', 'beef', 'beans']);
    expect(week.calcium.daysHad).toBe(1);
    expect(week.fiber.days.map((d) => d.grams)).toEqual([0, 0, 4, 0, 14, 0, 27]);
    expect(week.fiber.days[6].hit).toBe(true);
    expect(week.fiber.averageG).toBe(15);
    expect(week.loggedDays).toBe(3);
    expect(shortOn(week, 25)).toEqual(['calcium', 'fiber']);
    expect(shortOn(nutrientWeek([], '2026-12-22', 25), 25)).toEqual([]);
  });

  it('suggests foods that suit how they eat, new ones first, and safe ones while expecting', () => {
    const none = { diet: 'any' as const, avoid: [], practices: [] };
    for (let n = 0; n < 20; n++) {
      expect(mineralFoodsToAdd('iron', [], { ...none, diet: 'vegan' }, n, 3).every((f) => suitsDiet(f.diet, 'vegan'))).toBe(true);
      expect(mineralFoodsToAdd('calcium', [], { ...none, avoid: ['dairy'] }, n, 3).some((f) => f.contains.includes('dairy'))).toBe(false);
      const expecting = mineralFoodsToAdd('iron', [], { ...none, expecting: true }, n, 20).map((f) => f.key);
      expect(expecting).not.toContain('liver');
      expect(expecting).not.toContain('clams');
    }
    const beans = NUTRIENT_FOODS.filter((f) => f.key === 'beans');
    expect(mineralFoodsToAdd('iron', beans, none, 0, 20).at(-1)?.key).toBe('beans');
    expect(mineralFoodsToAdd('iron', [], { ...none, leaveOut: ['lentils'] }, 0, 20).map((f) => f.key)).not.toContain('lentils');
  });

  it('only tags recipes the app has, and their ingredients agree', () => {
    for (const key of DISHES_WITH_MINERALS) {
      const recipe = [...HOUSE_DISHES, ...FAMILY_DINNERS].find((r) => r.key === key);
      expect([key, recipe !== undefined]).toEqual([key, true]);
      const found = nutrientFoodsIn(recipeEnglish(recipe!)).flatMap((f) => f.brings);
      expect([key, dishNutrients(key).some((m) => found.includes(m) || m === 'iron')]).toEqual([key, true]);
    }
    expect(dishNutrients('no-such-dish')).toEqual([]);
  });
});
