// Stage 49: protein per dollar. Reading ingredient lines, matching foods (the
// longest name wins), what a dish costs per 20 g of protein (and when it gets
// no number at all), the shelf ranked for how someone eats, prices they set,
// and the shelf food a shopping list line names.

import { MEAL_KINDS } from '@core/aiSchemas.ts';
import { coachTopic, COACH_ACTIONS } from '@core/coachChat.ts';
import {
  bestValueIndex,
  cleanOverrides,
  DISH_MIN_PROTEIN_G,
  dishValue,
  PACK_PRICE_MAX,
  packOf,
  parseIngredient,
  priceLine,
  proteinForDollars,
  proteinShelf,
  SHELF_GROUPS,
  SHELF_KEYS,
  shelfFood,
  shelfFoodFor,
  valueTier,
} from '@core/proteinValue.ts';
import { RECIPES, recipesFor } from '@core/recipes.ts';

import { copy } from '@/copy/en-US.ts';

const ANY = { diet: 'any', avoid: [] } as const;

describe('reading an ingredient line', () => {
  it('splits the amount, the unit, a weight in brackets and the food', () => {
    expect(parseIngredient('1 cup (225 g) nonfat Greek yogurt')).toEqual({ qty: 1, unit: 'cup', bracketG: 225, food: 'nonfat greek yogurt' });
    expect(parseIngredient('5 oz chicken breast, sliced')).toMatchObject({ qty: 5, unit: 'oz', bracketG: null, food: 'chicken breast, sliced' });
    expect(parseIngredient('Shredded lettuce')).toEqual({ qty: null, unit: null, bracketG: null, food: 'shredded lettuce' });
  });

  it('reads fractions, mixed numbers, ranges and words', () => {
    expect(parseIngredient('1/2 cup rolled oats').qty).toBe(0.5);
    expect(parseIngredient('1 1/2 cups milk')).toMatchObject({ qty: 1.5, unit: 'cup' });
    expect(parseIngredient('1.5 tbsp peanut butter')).toMatchObject({ qty: 1.5, unit: 'tbsp' });
    expect(parseIngredient('½ cup berries').qty).toBe(0.5);
    expect(parseIngredient('1½ cups rice').qty).toBe(1.5);
    expect(parseIngredient('2-3 eggs').qty).toBe(2.5);
    expect(parseIngredient('2 to 4 tortillas').qty).toBe(3);
    expect(parseIngredient('A handful of ice')).toMatchObject({ qty: 1, unit: 'handful', food: 'ice' });
    expect(parseIngredient('two slices whole-grain bread')).toMatchObject({ qty: 2, unit: 'slice' });
  });

  it('skips sizes and finds a can by its weight', () => {
    const tuna = parseIngredient('1 small can (3 oz) tuna, drained');
    expect(tuna.unit).toBe('can');
    expect(tuna.bracketG).toBeCloseTo(85.05, 1);
    expect(tuna.food).toBe('tuna, drained');
    expect(parseIngredient('1 large whole-wheat tortilla')).toMatchObject({ qty: 1, unit: null, food: 'whole-wheat tortilla' });
  });

  it('never takes the start of a food for a unit', () => {
    expect(parseIngredient('1 cucumber').unit).toBeNull();
    expect(parseIngredient('2 green onions').unit).toBeNull();
    expect(parseIngredient('1 can (5 oz) tuna').unit).toBe('can');
  });
});

describe('matching a food', () => {
  it('lets the longest name win', () => {
    expect(priceLine('1.5 tbsp peanut butter').key).toBe('peanut_butter');
    expect(priceLine('1 cup soy milk').key).toBe('soy_milk');
    expect(priceLine('1 cup milk').key).toBe('milk');
    expect(priceLine('1/4 cup egg whites').key).toBe('egg_whites');
    expect(priceLine('3 eggs').key).toBe('eggs');
    expect(priceLine('2 oz rice noodles').key).toBe('rice_noodles');
    expect(priceLine('1 cup green beans').key).toBe('broccoli');
    expect(priceLine('3/4 cup cooked lentils').key).toBe('lentils_cooked');
    expect(priceLine('3 oz smoked salmon').key).toBe('smoked_salmon');
    expect(priceLine('2 tbsp light cream cheese').key).toBe('cream_cheese');
    expect(priceLine('1 bell pepper').key).toBe('pepper_veg');
    expect(priceLine('Black pepper').key).toBe('spice');
  });

  it('matches whole words only', () => {
    expect(priceLine('1 cup rice').key).toBe('rice');
    expect(priceLine('A handful of ice').key).toBe('free');
    expect(priceLine('1 tsp lime juice').key).toBe('spice');
    expect(priceLine('1 cup dragonfruit').key).toBeNull();
  });

  it('turns a line into grams, then dollars and protein', () => {
    const chicken = priceLine('5 oz chicken breast');
    expect(chicken.costUsd).toBeCloseTo((5 * 28.35 * 3.99) / 454, 2);
    expect(chicken.proteinG).toBeCloseTo(5 * 28.35 * 0.23, 1);
    expect(priceLine('3 eggs').proteinG).toBeCloseTo(18.9, 1);
    expect(priceLine('1 scoop (30 g) whey protein').proteinG).toBeCloseTo(22.5, 1);
    expect(priceLine('1 can (5 oz) tuna, drained').costUsd).toBeCloseTo(1.19, 2);
    expect(priceLine('1 cup water').costUsd).toBe(0);
  });
});

describe('a dish', () => {
  it('prices every built-in recipe, and every price makes sense', () => {
    for (const recipe of RECIPES) {
      const value = dishValue(recipe);
      expect(value).not.toBeNull();
      expect(value?.costUsd).toBeGreaterThan(0.5);
      expect(value?.costUsd).toBeLessThan(8);
      expect(value?.per20g).toBeGreaterThan(0.3);
      expect(value?.per20g).toBeLessThan(5);
      // The priced foods explain most of the protein each recipe says it has.
      const protein = recipe.ingredients.reduce((sum, line) => sum + priceLine(line).proteinG, 0);
      expect(protein / recipe.proteinG).toBeGreaterThan(0.6);
    }
  });

  it('finds a mix of smart buys and good value among the recipes', () => {
    const tiers = RECIPES.map((r) => dishValue(r)?.tier);
    expect(tiers.filter((t) => t === 'great').length).toBeGreaterThanOrEqual(2);
    expect(tiers.filter((t) => t === 'good').length).toBeGreaterThanOrEqual(5);
  });

  it('shares the cost over the protein, to the cent', () => {
    const value = dishValue({ ingredients: ['5 oz chicken breast', '1/2 cup cooked rice'], proteinG: 35 });
    const cost = priceLine('5 oz chicken breast').costUsd + priceLine('1/2 cup cooked rice').costUsd;
    expect(value).toEqual({ costUsd: Math.round(cost * 100) / 100, per20g: Math.round((cost / 35) * 20 * 100) / 100, tier: 'great' });
  });

  it('gives no number when it would mislead', () => {
    // Too little protein to talk about per 20 g.
    expect(dishValue({ ingredients: ['1 cup berries'], proteinG: DISH_MIN_PROTEIN_G - 1 })).toBeNull();
    // Too many lines it doesn't know.
    expect(dishValue({ ingredients: ['6 oz bison', '1 cup farro', '1 cup rice'], proteinG: 40 })).toBeNull();
    // The foods it knows can't explain the protein (the main protein is unknown).
    expect(dishValue({ ingredients: ['8 oz elk', '1 cup rice', '1 cup broccoli', '1 tsp olive oil'], proteinG: 50 })).toBeNull();
    // Nothing to price.
    expect(dishValue({ ingredients: [], proteinG: 30 })).toBeNull();
    expect(dishValue({ ingredients: ['3 eggs'], proteinG: Number.NaN })).toBeNull();
  });

  it('adds a little for one line it does not know', () => {
    const known = dishValue({ ingredients: ['5 oz chicken breast', '1 cup rice', '1 cup broccoli'], proteinG: 40 });
    const withUnknown = dishValue({ ingredients: ['5 oz chicken breast', '1 cup rice', '1 cup broccoli', 'A pinch of sumac'], proteinG: 40 });
    expect(withUnknown?.costUsd).toBeCloseTo((known?.costUsd ?? 0) + 0.4, 2);
  });

  it('picks the best value in a deal, once two have a price', () => {
    const a = dishValue({ ingredients: ['5 oz salmon fillet'], proteinG: 28 });
    const b = dishValue({ ingredients: ['3/4 cup cooked lentils', '2 eggs'], proteinG: 20 });
    expect(bestValueIndex([a, null, b])).toBe(2);
    expect(bestValueIndex([null, a])).toBeNull();
    expect(bestValueIndex([])).toBeNull();
  });
});

describe('tiers', () => {
  it('is kinder to a whole dish than to one food', () => {
    expect(valueTier(0.75, 'food')).toBe('great');
    expect(valueTier(0.76, 'food')).toBe('good');
    expect(valueTier(1.26, 'food')).toBe('fair');
    expect(valueTier(1.0, 'dish')).toBe('great');
    expect(valueTier(1.6, 'dish')).toBe('good');
    expect(valueTier(1.61, 'dish')).toBe('fair');
  });
});

describe('the shelf', () => {
  it('ranks every food, cheapest protein first', () => {
    const shelf = proteinShelf(ANY);
    expect(shelf).toHaveLength(SHELF_KEYS.length);
    for (let i = 1; i < shelf.length; i += 1) expect(shelf[i].per20g).toBeGreaterThanOrEqual(shelf[i - 1].per20g);
    expect(shelf.slice(0, 3).every((i) => i.tier === 'great')).toBe(true);
    expect(shelf.map((i) => i.group).every((g) => (SHELF_GROUPS as readonly string[]).includes(g))).toBe(true);
    // Beans and lentils beat salmon by a mile.
    expect(shelf[0].gramsPerDollar).toBeGreaterThan(shelf[shelf.length - 1].gramsPerDollar * 5);
  });

  it('follows the diet and what they avoid', () => {
    const vegan = proteinShelf({ diet: 'vegan', avoid: [] }).map((i) => i.key);
    expect(vegan).toContain('lentils');
    expect(vegan).toContain('tofu');
    expect(vegan).not.toContain('eggs');
    expect(vegan).not.toContain('milk');
    expect(vegan).not.toContain('chicken_breast');
    const pescatarian = proteinShelf({ diet: 'pescatarian', avoid: ['shellfish'] }).map((i) => i.key);
    expect(pescatarian).toContain('canned_tuna');
    expect(pescatarian).not.toContain('shrimp');
    expect(pescatarian).not.toContain('pork_loin');
    const noSoyNoNuts = proteinShelf({ diet: 'vegan', avoid: ['soy', 'nuts', 'gluten'] }).map((i) => i.key);
    expect(noSoyNoNuts.some((k) => ['tofu', 'tempeh', 'edamame', 'soy_milk', 'peanuts', 'peanut_butter', 'oats', 'wheat_gluten'].includes(k))).toBe(false);
    expect(noSoyNoNuts).toContain('lentils');
  });

  it('follows kosher, halal, paleo, keto and the meats they skip', () => {
    const kosher = proteinShelf({ ...ANY, practices: ['kosher'] }).map((i) => i.key);
    expect(kosher).not.toContain('pork_loin');
    expect(kosher).not.toContain('shrimp');
    expect(kosher).toContain('chicken_breast');
    expect(proteinShelf({ ...ANY, practices: ['halal'] }).map((i) => i.key)).not.toContain('pork_loin');
    const paleo = proteinShelf({ ...ANY, practices: ['paleo'] }).map((i) => i.key);
    expect(paleo).toContain('eggs');
    expect(paleo.some((k) => ['lentils', 'milk', 'whey', 'tofu', 'oats', 'peanut_butter'].includes(k))).toBe(false);
    expect(proteinShelf({ ...ANY, practices: ['keto'] }).map((i) => i.key)).not.toContain('oats');
    expect(proteinShelf({ ...ANY, practices: ['no_red_meat'] }).map((i) => i.key)).not.toContain('ground_beef');
  });

  it('leaves out foods they told the coach about', () => {
    const shelf = proteinShelf({ ...ANY, leaveOut: ['chicken', 'cheese'] }).map((i) => i.key);
    expect(shelf).not.toContain('chicken_breast');
    expect(shelf).not.toContain('chicken_thighs');
    expect(shelf).not.toContain('cottage_cheese');
    expect(shelf).not.toContain('string_cheese');
    expect(shelf).toContain('eggs');
  });

  it('works out what $5 buys', () => {
    const lentils = shelfFood('lentils');
    expect(lentils.gramsPerDollar).toBe(64);
    expect(proteinForDollars(lentils, 5)).toBe(320);
  });
});

describe('prices they set', () => {
  it('changes the shelf and every dish that uses the food', () => {
    const before = shelfFood('lentils');
    const after = shelfFood('lentils', { lentils: 3.38 });
    expect(after.packUsd).toBe(3.38);
    expect(after.mine).toBe(true);
    expect(before.mine).toBe(false);
    expect(after.per20g).toBeCloseTo(before.per20g * 2, 1);
    const bolognese = RECIPES.find((r) => r.key === 'lentil-bolognese');
    expect(bolognese).toBeDefined();
    if (!bolognese) return;
    expect(dishValue(bolognese, { lentils: 3.38 })?.costUsd).toBeGreaterThan(dishValue(bolognese)?.costUsd ?? 0);
    // Cheaper chicken makes chicken cheaper, and nothing else.
    const bowl = RECIPES.find((r) => r.key === 'chicken-burrito-bowl');
    if (!bowl) return;
    expect(dishValue(bowl, { chicken_breast: 1.99 })?.per20g).toBeLessThan(dishValue(bowl)?.per20g ?? 0);
    expect(dishValue(bolognese, { chicken_breast: 1.99 })).toEqual(dishValue(bolognese));
  });

  it('cleans what was saved', () => {
    expect(cleanOverrides({ lentils: 2.499, eggs: -1, tofu: 0, whey: PACK_PRICE_MAX + 1, salmon: '9', unicorn: 3, milk: 4.1 })).toEqual({ lentils: 2.5, milk: 4.1 });
    expect(cleanOverrides(null)).toEqual({});
    expect(cleanOverrides('lentils')).toEqual({});
    expect(packOf('eggs')).toEqual({ g: 600, usd: 3.29 });
  });
});

describe('the shelf food a list line names', () => {
  it('finds protein foods, and the shelf food a cooked form comes from', () => {
    expect(shelfFoodFor('chicken breast')?.key).toBe('chicken_breast');
    expect(shelfFoodFor('5 oz chicken breast, sliced')?.key).toBe('chicken_breast');
    expect(shelfFoodFor('3/4 cup cooked lentils')?.key).toBe('lentils');
    expect(shelfFoodFor('nonfat greek yogurt')?.key).toBe('greek_yogurt');
    expect(shelfFoodFor('black beans')?.key).toBe('canned_beans');
    expect(shelfFoodFor('Dried lentils', { lentils: 2 })?.packUsd).toBe(2);
  });

  it('is null for anything that is not a protein food', () => {
    expect(shelfFoodFor('rice')).toBeNull();
    expect(shelfFoodFor('spinach')).toBeNull();
    expect(shelfFoodFor('olive oil')).toBeNull();
    expect(shelfFoodFor('turkey sausage links')).toBeNull();
    expect(shelfFoodFor('paper towels')).toBeNull();
  });
});

describe('the words for it', () => {
  it('names, packs and tips every shelf food', () => {
    for (const key of SHELF_KEYS) {
      expect(copy.value.foods[key]).toBeTruthy();
      expect(copy.value.packs[key]).toBeTruthy();
      expect(copy.value.tips[key]).toBeTruthy();
    }
    for (const g of ['all', ...SHELF_GROUPS]) expect(copy.value.filters[g]).toBeTruthy();
  });

  it('writes dollars and cents', () => {
    expect(copy.value.chip(0.6)).toBe('$0.60 per 20g protein');
    expect(copy.value.pack(1.69, 'a 1 lb bag')).toBe('$1.69 for a 1 lb bag');
  });
});

describe('Coach', () => {
  it('hears a question about cheap protein', () => {
    for (const text of ['What is the cheapest protein?', "I'm broke, what should I buy", 'protein on a budget', 'Is whey expensive?', 'best bang for my buck']) {
      expect(coachTopic(text)).toBe('money');
    }
    expect(coachTopic('How much protein today?')).toBe('protein');
    expect(COACH_ACTIONS).toContain('value');
  });

  it('can still cook every meal kind with a price', () => {
    for (const meal of MEAL_KINDS) expect(recipesFor(meal).every((r) => dishValue(r) !== null)).toBe(true);
  });
});
