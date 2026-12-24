import {
  cleanPlantKeys,
  clampFiber,
  EASY_ADDS,
  easyAddsFor,
  fiberOn,
  fiberTargetG,
  findPlants,
  FULL_BLOOM,
  gardenFor,
  type GardenMeal,
  mealFiber,
  mealPlants,
  newPlantsIn,
  PLANTS,
  plantsAndFiber,
  plantsAvoided,
} from '@core/plants.ts';

const keys = (text: string) => findPlants(text).map((p) => p.key);

let n = 0;
function meal(foodName: string, date: string, extra: Partial<GardenMeal> = {}): GardenMeal {
  n += 1;
  return { id: `m${n}`, foodName, date, loggedAt: `${date}T${String(8 + (n % 12)).padStart(2, '0')}:00:00Z`, servings: 1, plants: null, fiberGPerServing: null, ...extra };
}

describe('finding plants in a food name', () => {
  it('finds each plant once, with plurals', () => {
    expect(keys('Black beans and brown rice')).toEqual(expect.arrayContaining(['black beans', 'brown rice']));
    expect(keys('Black beans and brown rice')).not.toContain('rice');
    expect(keys('Two bananas')).toEqual(['banana']);
    expect(keys('Mixed berries')).toContain('berries');
  });

  it('knows dishes as their plants', () => {
    expect(keys('Pepperoni pizza')).toEqual(expect.arrayContaining(['tomato', 'wheat']));
    expect(keys('Guacamole and chips')).toEqual(expect.arrayContaining(['avocado', 'lime', 'onion', 'cilantro']));
    expect(keys('Chana masala')).toEqual(expect.arrayContaining(['chickpeas', 'tomato', 'onion']));
  });

  it('counts a generic "veggies" as one plant, not three', () => {
    expect(keys('Chicken and veggies')).toEqual(['mixed vegetables']);
  });

  it('does not count a meat-only meal', () => {
    expect(keys('Grilled chicken')).toEqual([]);
    expect(plantsAndFiber('Grilled chicken')).toEqual({ plants: [], fiberG: 0 });
  });

  it('finds plants in a recipe\'s ingredients', () => {
    const { plants, fiberG } = plantsAndFiber('Weeknight tacos', ['1 can black beans', '1 red onion', '2 cups spinach']);
    expect(plants).toEqual(expect.arrayContaining(['black beans', 'onion', 'spinach']));
    expect(fiberG).toBeGreaterThan(5);
  });

  it('keeps a juice\'s plant but little of its fiber', () => {
    const juice = plantsAndFiber('Orange juice');
    expect(juice.plants).toHaveLength(1);
    expect(juice.fiberG).toBeLessThan(1);
  });

  it('gives whole wheat more fiber than white bread', () => {
    expect(plantsAndFiber('Whole wheat toast').fiberG).toBeGreaterThan(plantsAndFiber('Toast').fiberG);
  });
});

describe('cleaning plant keys and fiber', () => {
  it('maps plain names to known keys, once each, and drops the rest', () => {
    expect(cleanPlantKeys(['black bean', 'black beans', 'spinach', 'unobtainium', 3, null])).toEqual(['black beans', 'spinach']);
    expect(cleanPlantKeys('beans')).toEqual([]);
  });

  it('caps the list at 16', () => {
    expect(cleanPlantKeys([...PLANTS.keys()])).toHaveLength(16);
  });

  it('clamps fiber to a sane per-serving range', () => {
    expect(clampFiber(-3)).toBe(0);
    expect(clampFiber(Number.NaN)).toBe(0);
    expect(clampFiber(12.345)).toBe(12.3);
    expect(clampFiber(500)).toBe(30);
  });
});

describe('fiber target', () => {
  it('is 14g per 1,000 calories the body uses, between 21 and 38', () => {
    expect(fiberTargetG(2000, false)).toBe(28);
    expect(fiberTargetG(1200, false)).toBe(21);
    expect(fiberTargetG(4000, false)).toBe(38);
  });

  it('gives at least 28g when pregnant or breastfeeding', () => {
    expect(fiberTargetG(1600, true)).toBe(28);
    expect(fiberTargetG(2600, true)).toBe(36);
  });

  it('never drops for a bad number', () => {
    expect(fiberTargetG(Number.NaN, false)).toBe(28);
  });
});

describe('the week\'s garden', () => {
  it('counts each plant once and remembers the meal that planted it', () => {
    const first = meal('Oatmeal with banana', '2026-12-07');
    const second = meal('Banana smoothie', '2026-12-08');
    const garden = gardenFor('2026-12-07', '2026-12-13', [second, first]);
    expect(garden.count).toBe(2);
    const banana = garden.flowers.find((f) => f.plant.key === 'banana');
    expect(banana).toMatchObject({ firstMealId: first.id, firstDate: '2026-12-07', times: 2 });
    expect(newPlantsIn(first.id, garden).map((p) => p.key)).toEqual(expect.arrayContaining(['oats', 'banana']));
    expect(newPlantsIn(second.id, garden)).toEqual([]);
  });

  it('leaves out meals from other weeks', () => {
    const garden = gardenFor('2026-12-07', '2026-12-13', [meal('Kale salad', '2026-12-06'), meal('Apple', '2026-12-14')]);
    expect(garden.count).toBe(0);
    expect(garden.stage).toBe(0);
  });

  it('uses stored plants over the name, and the name when none are stored', () => {
    expect(mealPlants({ foodName: 'Burrito bowl', plants: ['corn', 'black beans'] })).toEqual(['corn', 'black beans']);
    expect(mealPlants({ foodName: 'Apple', plants: [] })).toEqual(['apple']);
  });

  it('groups flowers and reaches each stage', () => {
    const rows = [...PLANTS.values()].slice(0, FULL_BLOOM);
    const meals = rows.map((p) => meal(p.name, '2026-12-09', { plants: [p.key] }));
    const garden = gardenFor('2026-12-07', '2026-12-13', meals);
    expect(garden.count).toBe(FULL_BLOOM);
    expect(garden.stage).toBe(FULL_BLOOM);
    expect(Object.values(garden.byGroup).reduce((a, b) => a + b, 0)).toBe(FULL_BLOOM);
    expect(gardenFor('2026-12-07', '2026-12-13', meals.slice(0, 12)).stage).toBe(10);
    expect(gardenFor('2026-12-07', '2026-12-13', meals.slice(0, 21)).stage).toBe(20);
  });

  it('adds up fiber for the portion eaten on one day', () => {
    const day = [
      meal('Lentil soup', '2026-12-09', { fiberGPerServing: 8, servings: 1.5 }),
      meal('Apple', '2026-12-09'),
      meal('Apple', '2026-12-08'),
    ];
    expect(mealFiber(day[0])).toBe(12);
    expect(fiberOn('2026-12-09', day)).toBe(12 + plantsAndFiber('Apple').fiberG);
  });
});

describe('easy adds', () => {
  it('suggests plants the week does not have yet', () => {
    const garden = gardenFor('2026-12-07', '2026-12-13', [meal('Berries', '2026-12-08')]);
    const adds = easyAddsFor(garden, [], 0);
    expect(adds).toHaveLength(3);
    expect(adds.map((a) => a.key)).not.toContain('berries');
  });

  it('rotates with the day', () => {
    const empty = gardenFor('2026-12-07', '2026-12-13', []);
    expect(easyAddsFor(empty, [], 0)[0].key).not.toBe(easyAddsFor(empty, [], 1)[0].key);
    expect(easyAddsFor(empty, [], -1)).toHaveLength(3);
  });

  it('every easy add is a real plant', () => {
    for (const add of EASY_ADDS) expect(PLANTS.has(add.key)).toBe(true);
  });

  it('respects allergies and foods to avoid', () => {
    const avoided = plantsAvoided(['nuts', 'soy', 'gluten']);
    expect(avoided).toEqual(expect.arrayContaining(['almond', 'walnut', 'edamame', 'wheat']));
    expect(avoided).not.toContain('chia');
    // Better help 3: flax is one to ask about first while pregnant or breastfeeding.
    expect(avoided).not.toContain('flax');
    expect(plantsAvoided([], true)).toEqual(['flax']);
    const empty = gardenFor('2026-12-07', '2026-12-13', []);
    for (let day = 0; day < EASY_ADDS.length; day += 1) {
      for (const add of easyAddsFor(empty, avoided, day)) expect(avoided).not.toContain(add.key);
    }
  });
});
