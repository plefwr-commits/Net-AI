import {
  cleanTranscript,
  looserQueries,
  portionNumbers,
  singular,
  snapServings,
  splitSpokenFoods,
  spokenPortion,
  VOICE_MAX_CHARS,
  VOICE_MAX_ITEMS,
} from '@core/voiceMeal.ts';

const brief = (text: string) => splitSpokenFoods(text).map((f) => [f.query, f.quantity, f.unit, f.size]);

describe('cleaning what the phone sends', () => {
  it('keeps one tidy line', () => {
    expect(cleanTranscript('  two eggs\n\tand   toast ')).toBe('two eggs and toast');
  });

  it('refuses nothing, non-text and noise', () => {
    expect(cleanTranscript('')).toBeNull();
    expect(cleanTranscript('   ')).toBeNull();
    expect(cleanTranscript('1 2 3')).toBeNull();
    expect(cleanTranscript(42)).toBeNull();
    expect(cleanTranscript(null)).toBeNull();
  });

  it('caps the length', () => {
    expect(cleanTranscript('egg '.repeat(300))?.length).toBeLessThanOrEqual(VOICE_MAX_CHARS);
  });
});

describe('splitting what was said into foods', () => {
  it('splits on commas, and, with, plus', () => {
    expect(brief('Two eggs, toast and a latte')).toEqual([
      ['egg', 2, null, null],
      ['toast', null, null, null],
      ['latte', 1, null, null],
    ]);
    expect(brief('oatmeal with blueberries plus a banana')).toEqual([
      ['oatmeal', null, null, null],
      ['blueberries', null, null, null],
      ['banana', 1, null, null],
    ]);
  });

  it('drops the openers and time words', () => {
    expect(brief('For breakfast I had a bowl of greek yogurt this morning')).toEqual([['greek yogurt', 1, 'bowl', null]]);
    expect(brief("um so I've just eaten a large apple")).toEqual([['apple', 1, null, 'large']]);
    expect(brief("I'm having a protein shake after my workout")).toEqual([['protein shake', 1, null, null]]);
  });

  it('reads amounts in words and digits', () => {
    expect(brief('200 grams of chicken breast')).toEqual([['chicken breast', 200, 'g', null]]);
    expect(brief('200g rice')).toEqual([['rice', 200, 'g', null]]);
    expect(brief('6 oz salmon')).toEqual([['salmon', 6, 'oz', null]]);
    expect(brief('half an avocado')).toEqual([['avocado', 0.5, null, null]]);
    expect(brief('a couple of slices of turkey')).toEqual([['turkey', 2, 'slice', null]]);
    expect(brief('one and a half cups of rice')).toEqual([['rice', 1.5, 'cup', null]]);
    expect(brief('2 and a half scoops of protein powder')).toEqual([['protein powder', 2.5, 'scoop', null]]);
    expect(brief('1/2 cup oats')).toEqual([['oat', 0.5, 'cup', null]]);
    expect(brief('a dozen almonds')).toEqual([['almond', 12, null, null]]);
    expect(brief('two hundred grams of tofu')).toEqual([['tofu', 200, 'g', null]]);
    expect(brief('three tablespoons of peanut butter')).toEqual([['peanut butter', 3, 'tbsp', null]]);
    expect(brief('some cottage cheese')).toEqual([['cottage cheese', null, null, null]]);
  });

  it('keeps dishes with "and" in the name together', () => {
    expect(brief('mac and cheese and a salad')).toEqual([
      ['mac and cheese', null, null, null],
      ['salad', 1, null, null],
    ]);
    expect(brief('coffee with half and half')).toEqual([
      ['coffee', null, null, null],
      ['half and half', null, null, null],
    ]);
    expect(brief('chips and salsa, rice and beans')).toEqual([
      ['chip and salsa', null, null, null],
      ['rice and bean', null, null, null],
    ]);
  });

  it('knows a quarter pounder is not a quarter of something', () => {
    expect(brief('a quarter pounder')).toEqual([['quarter pounder', 1, null, null]]);
    expect(brief('a quarter cup of walnuts')).toEqual([['walnut', 0.25, 'cup', null]]);
  });

  it('drops the place a food came from', () => {
    const [food] = splitSpokenFoods('a chicken burrito from Chipotle');
    expect(food.query).toBe('chicken burrito');
    expect(food.said).toBe('a chicken burrito from chipotle');
  });

  it('keeps whole milk whole', () => {
    expect(brief('a glass of whole milk')).toEqual([['whole milk', 1, 'glass', null]]);
  });

  it('skips pieces with no food in them', () => {
    expect(brief('and, then, um')).toEqual([]);
    expect(brief('')).toEqual([]);
  });

  it(`stops at ${VOICE_MAX_ITEMS} foods`, () => {
    expect(splitSpokenFoods('apple, pear, plum, kiwi, grape, fig, date, lime, lemon, melon')).toHaveLength(VOICE_MAX_ITEMS);
  });

  it('singular finds the list name', () => {
    expect(singular('eggs')).toBe('egg');
    expect(singular('tomatoes')).toBe('tomato');
    expect(singular('sandwiches')).toBe('sandwich');
    expect(singular('berries')).toBe('berries');
    expect(singular('hummus')).toBe('hummus');
    expect(singular('swiss')).toBe('swiss');
    expect(singular('oats')).toBe('oat');
  });
});

describe('matching a portion', () => {
  const egg = [
    { label: '1 large', grams: 50 },
    { label: '1 medium', grams: 44 },
    { label: '1 cup (4.86 large eggs)', grams: 243 },
    { label: '100 g', grams: 100 },
  ];
  const rice = [
    { label: '1 cup', grams: 158 },
    { label: '0.5 cup', grams: 79 },
    { label: '1 oz', grams: 28.35 },
    { label: '100 g', grams: 100 },
  ];
  const waffles = [
    { label: '2 waffles', grams: 70 },
    { label: '100 g', grams: 100 },
  ];

  it('counts with a size that matches, or a medium', () => {
    expect(spokenPortion(egg, { query: 'egg', quantity: 2, unit: null, size: 'large' })).toEqual({ portion: egg[0], servings: 2 });
    expect(spokenPortion(egg, { query: 'egg', quantity: 3, unit: null, size: null })).toEqual({ portion: egg[1], servings: 3 });
  });

  it('uses the list measure for cups and divides by its count', () => {
    expect(spokenPortion(rice, { query: 'rice', quantity: 1.5, unit: 'cup', size: null })).toEqual({ portion: rice[0], servings: 1.5 });
    expect(spokenPortion(waffles, { query: 'waffle', quantity: 3, unit: null, size: null })).toEqual({ portion: waffles[0], servings: 1.5 });
  });

  it('makes a portion of exactly the weight said', () => {
    expect(spokenPortion(rice, { query: 'rice', quantity: 200, unit: 'g', size: null })).toEqual({ portion: { label: '200 g', grams: 200 }, servings: 1 });
    expect(spokenPortion(rice, { query: 'salmon', quantity: 6, unit: 'oz', size: null })).toEqual({ portion: { label: '6 oz', grams: 170 }, servings: 1 });
  });

  it('stands in for a measure the list does not have', () => {
    expect(spokenPortion(rice, { query: 'rice', quantity: 1, unit: 'bowl', size: null })).toEqual({ portion: rice[0], servings: 1.5 });
    expect(spokenPortion(rice, { query: 'rice', quantity: 1, unit: 'handful', size: null })).toEqual({ portion: rice[2], servings: 1 });
  });

  it('falls back to the first household measure, then to 100 g', () => {
    expect(spokenPortion(rice, { query: 'rice', quantity: null, unit: null, size: null })).toEqual({ portion: rice[0], servings: 1 });
    expect(spokenPortion([], { query: 'x', quantity: null, unit: null, size: null })).toEqual({ portion: { label: '100 g', grams: 100 }, servings: 1 });
  });

  it('snaps servings to quarters inside what a meal can hold', () => {
    expect(snapServings(0.1)).toBe(0.25);
    expect(snapServings(1.6)).toBe(1.5);
    expect(snapServings(99)).toBe(20);
    expect(snapServings(Number.NaN)).toBe(1);
  });

  it('works out numbers from per-100 g values', () => {
    expect(portionNumbers({ kcalPer100g: 143, proteinGPer100g: 12.6 }, 50)).toEqual({ calories: 72, proteinG: 6.3 });
  });

  it('loosens a query from the front', () => {
    expect(looserQueries('spicy chicken noodle soup')).toEqual(['chicken noodle soup', 'noodle soup']);
    expect(looserQueries('egg')).toEqual([]);
  });
});
