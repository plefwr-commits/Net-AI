import { addDays } from '@core/days.ts';
import { foodsForNeeds, needsOf } from '@core/feelGood.ts';
import {
  bledAfterYear,
  CHANGE_KEEP_DAYS,
  type ChangeDay,
  changeNeeds,
  cleanChangeDay,
  COMPARE_DAYS,
  flashesByWeek,
  hadOn,
  hotDays,
  isSpicyDish,
  lastDays,
  LEARN_DAYS,
  learnFrom,
  MAX_FLASHES,
  spottedByDay,
  type Trigger,
  triggersIn,
  verdictOf,
  withChangeDay,
} from '@core/perimenopause.ts';
import { needsNoHeat, RECIPES, recipeEnglish } from '@core/recipes.ts';
import type { MealKind } from '@core/aiSchemas.ts';

const TODAY = '2026-12-22';
const back = (n: number) => addDays(TODAY, -n);
const day = (n: number, over: Partial<ChangeDay> = {}): ChangeDay => ({ date: back(n), flashes: 0, signs: [], had: [], not: [], ...over });
/** One day for each entry, newest first. */
const days = (count: number, f: (n: number) => Partial<ChangeDay>) => Array.from({ length: count }, (_, n) => day(n, f(n)));

describe('a day in perimenopause (Better help 2)', () => {
  it('reads a stored day back, and nothing that is not one', () => {
    expect(cleanChangeDay({ date: TODAY, flashes: 3, signs: ['foggy', 'sweats', 'x'], had: ['spicy', 'tea'], not: ['spicy', 'alcohol'] })).toEqual({ date: TODAY, flashes: 3, signs: ['sweats', 'foggy'], had: ['spicy'], not: ['alcohol'] });
    expect(cleanChangeDay({ date: TODAY, flashes: -4 })).toEqual({ date: TODAY, flashes: 0, signs: [], had: null, not: [] });
    expect(cleanChangeDay({ date: TODAY, flashes: 900 })?.flashes).toBe(MAX_FLASHES);
    for (const bad of [null, 4, {}, { date: 'today' }]) expect(cleanChangeDay(bad)).toBeNull();
  });

  it('changes one thing and keeps the rest of the day, newest first, for about four months', () => {
    const old = day(CHANGE_KEEP_DAYS + 1);
    const list = withChangeDay([day(1), old], TODAY, { flashes: 2 });
    expect(list.map((d) => d.date)).toEqual([TODAY, back(1)]);
    expect(list[0]).toMatchObject({ flashes: 2, had: null });
    expect(withChangeDay(list, TODAY, { signs: ['sweats'], had: ['caffeine'] })[0]).toEqual({ date: TODAY, flashes: 2, signs: ['sweats'], had: ['caffeine'], not: [] });
  });
});

describe('what a meal has, from its name (Better help 2)', () => {
  const has = (name: string, ...triggers: Trigger[]) => expect([name, triggersIn(name)]).toEqual([name, triggers]);

  it('finds caffeine, and leaves decaf and coffee cake alone', () => {
    for (const name of ['Iced latte', 'Black coffee', 'Green tea', 'Diet Coke', 'Café con leche', 'Té verde', 'Cold brew', '2 espressos']) has(name, 'caffeine');
    for (const name of ['Decaf coffee', 'Coffee cake', 'Herbal tea', 'Café descafeinado', 'Chamomile tea', 'Iced water', 'Tomate', 'Coleslaw']) has(name);
  });

  it('finds alcohol, and not the dishes named after it', () => {
    for (const name of ['Glass of red wine', '2 beers', 'Mimosas', 'Margarita', 'Copa de vino', 'Cerveza', 'Gin and tonic']) has(name, 'alcohol');
    for (const name of ['Chicken with red wine vinegar', 'Penne alla vodka', 'Shrimp cocktail', 'Non-alcoholic beer', 'Old-fashioned oats', 'Beer-battered fish', 'Cerveza sin alcohol', 'Ginger ale', 'Margarita pizza', 'Root beer', 'Cóctel de camarón', 'Fish with cocktail sauce']) has(name);
  });

  it('finds heat, and not a restaurant with a pepper in its name', () => {
    for (const name of ['Spicy tuna roll', 'Chicken curry', 'Buffalo wings', 'Eggs with hot sauce', 'Jalapeño poppers', 'Beef chili', 'Tacos con chile', 'Sopa picante']) has(name, 'spicy');
    for (const name of ['Chipotle burrito bowl', 'Bell peppers and rice', 'Hot chocolate', 'Hot dog', 'Mild salsa', 'Salsa sin picante', 'Chilaquiles']) has(name);
    has('Spicy margarita', 'alcohol', 'spicy');
    has('Espresso martini', 'caffeine', 'alcohol');
  });

  it('adds up a day of meals', () => {
    expect(spottedByDay([
      { date: TODAY, foodName: 'Chicken curry' },
      { date: TODAY, foodName: 'Latte' },
      { date: back(1), foodName: 'Oatmeal' },
    ])).toEqual({ [TODAY]: ['caffeine', 'spicy'] });
  });

  it('counts what she said, and a meal logged later, but not one she corrected', () => {
    expect(hadOn(day(0, { had: ['caffeine'] }), ['alcohol'])).toEqual(['caffeine', 'alcohol']);
    expect(hadOn(day(0, { had: [], not: ['caffeine'] }), ['caffeine'])).toEqual([]);
  });
});

describe('her days in a picture (Better help 2)', () => {
  it('keeps a day with nothing noted apart from a day without hot flashes', () => {
    const shown = lastDays([day(0), day(2, { flashes: 3 })], TODAY, 3);
    expect(shown.map((s) => s.day?.flashes ?? null)).toEqual([3, null, 0]);
  });

  it('averages a week only over the days she noted, and says nothing about a week with too few', () => {
    expect(flashesByWeek([day(0, { flashes: 2 }), day(1, { flashes: 4 }), day(3)], TODAY)).toEqual({ now: 2, before: null });
    expect(flashesByWeek([day(0), day(1)], TODAY)).toEqual({ now: null, before: null });
  });

  it('counts the days with a hot flash or a night sweat', () => {
    expect(hotDays([day(0, { flashes: 1 }), day(1, { signs: ['sweats'] }), day(2, { signs: ['achy'] }), day(9, { flashes: 5 })], TODAY)).toBe(2);
  });
});

describe('what goes with them (Better help 2)', () => {
  it('waits for two weeks of answered days', () => {
    expect(learnFrom(days(LEARN_DAYS - 1, () => ({ flashes: 1 })), {}, TODAY)).toEqual({ days: LEARN_DAYS - 1, quiet: false, comparisons: null });
    // A tap for a hot flash alone doesn't say what the day had.
    expect(learnFrom(days(30, () => ({ flashes: 1, had: null })), {}, TODAY).days).toBe(0);
  });

  it('finds a clear link, with the numbers behind it', () => {
    const learned = learnFrom(days(28, (n) => (n % 3 === 0 ? { flashes: 4, signs: ['sweats'], had: ['alcohol'] } : { flashes: 1 })), {}, TODAY);
    expect(learned.comparisons?.find((c) => c.trigger === 'alcohol')).toMatchObject({ verdict: 'goes', withIt: 5, without: 1, daysWith: 10, daysWithout: 18 });
  });

  it('says there is no link once it has seen enough days, so nobody gives something up for nothing', () => {
    const learned = learnFrom(days(28, (n) => ({ flashes: n % 3, had: n % 2 ? ['spicy'] : [] })), {}, TODAY);
    expect(verdictOf(learned, 'spicy')).toBe('none');
  });

  it('never says something goes with fewer hot flashes', () => {
    const learned = learnFrom(days(30, (n) => (n % 2 ? { flashes: 0, had: ['alcohol'] } : { flashes: 5 })), {}, TODAY);
    expect(verdictOf(learned, 'alcohol')).toBe('none');
  });

  it('has nothing to compare for something she has nearly every day, or nearly never', () => {
    const learned = learnFrom(days(28, (n) => ({ flashes: 2, had: n === 5 ? ['alcohol'] : ['caffeine'] })), {}, TODAY);
    expect(verdictOf(learned, 'caffeine')).toBe('most');
    expect(verdictOf(learned, 'alcohol')).toBe('few');
  });

  it('is not carried away by a few bad days', () => {
    // Four days with, one of them a very bad one.
    const learned = learnFrom(days(20, (n) => (n < 4 ? { flashes: n === 0 ? 8 : 1, had: ['spicy'] } : { flashes: 1 })), {}, TODAY);
    expect(verdictOf(learned, 'spicy')).toBe('unclear');
  });

  it('almost never sees a link that is not there', () => {
    // A steady stream of made-up numbers: flashes and triggers that have nothing to do with each other.
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    let wrong = 0;
    for (let i = 0; i < 400; i++) {
      const learned = learnFrom(days(28, () => ({ flashes: Math.floor(next() * 5), had: next() < 0.4 ? ['alcohol'] : [] })), {}, TODAY);
      if (verdictOf(learned, 'alcohol') === 'goes') wrong += 1;
    }
    expect(wrong / 400).toBeLessThan(0.05);
  });

  it('has nothing to look for when there were none', () => {
    expect(learnFrom(days(20, () => ({ had: ['caffeine'] })), {}, TODAY)).toEqual({ days: 20, quiet: true, comparisons: null });
  });

  it('only looks as far back as the phone has her meals', () => {
    expect(learnFrom(days(90, () => ({ flashes: 1 })), {}, TODAY).days).toBe(COMPARE_DAYS);
  });
});

describe('foods for a hot, achy or foggy day (Better help 2)', () => {
  const anyone = { diet: 'any' as const, avoid: [], focus: null };
  const pick = (needs: Parameters<typeof foodsForNeeds>[0]['needs'], meal: MealKind, over: { dayNumber?: number; mild?: boolean } = {}) =>
    foodsForNeeds({ needs, topics: ['perimenopause'], short: [], meal, prefs: anyone, dayNumber: 3, count: 3, ...over }).map((p) => p.recipe);

  it('asks for them, together with the rest of her day', () => {
    expect(changeNeeds(null)).toEqual([]);
    expect(changeNeeds(day(0))).toEqual([]);
    expect(changeNeeds(day(0, { flashes: 1, signs: ['achy', 'foggy'] }))).toEqual(['hot', 'sore', 'foggy']);
    expect(changeNeeds(day(0, { signs: ['sweats'] }))).toEqual(['hot']);
    expect(needsOf(null, { signs: ['cramps', 'headache'], need: 'period' }, ['hot', 'sore'])).toEqual(['cramps', 'hot', 'sore', 'period']);
    expect(needsOf(null, null, [])).toEqual(['good']);
  });

  it('brings dishes that need no stove on a hot day, at dinner too', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      const dishes = pick(['hot'], meal, { mild: true });
      expect(dishes).toHaveLength(3);
      for (const r of dishes) {
        expect([r.key, needsNoHeat(r)]).toEqual([r.key, true]);
        expect([r.key, isSpicyDish(recipeEnglish(r))]).toEqual([r.key, false]);
      }
    }
  });

  it('takes turns, since hot flashes can come every day', () => {
    const first = new Set([1, 2, 3, 4, 5, 6, 7].map((dayNumber) => pick(['hot'], 'lunch', { dayNumber, mild: true })[0].key));
    expect(first.size).toBeGreaterThanOrEqual(3);
  });

  it('leaves spicy dishes out when asked, and only then', () => {
    const spicy = RECIPES.filter((r) => isSpicyDish(recipeEnglish(r))).map((r) => r.key);
    expect(spicy).toEqual(expect.arrayContaining(['tandoori-chicken-wrap', 'gochujang-chicken-lettuce-wraps', 'jerk-chicken-rice-peas', 'spicy-tuna-rice-cakes']));
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      for (let dayNumber = 0; dayNumber < 7; dayNumber++) {
        for (const r of foodsForNeeds({ needs: ['good'], topics: ['perimenopause'], short: [], meal, prefs: anyone, dayNumber, count: 12, mild: true })) expect(spicy).not.toContain(r.recipe.key);
      }
    }
    expect(foodsForNeeds({ needs: ['good'], topics: [], short: [], meal: 'lunch', prefs: anyone, dayNumber: 1, count: 40 }).map((p) => p.recipe.key)).toContain('tandoori-chicken-wrap');
  });
});

describe('periods that stop (Better help 2)', () => {
  it('notices bleeding after a year without one', () => {
    expect(bledAfterYear([TODAY, back(366)], TODAY)).toBe(true);
    expect(bledAfterYear([back(3), back(3 + 365)], TODAY)).toBe(true);
    expect(bledAfterYear([TODAY, back(364)], TODAY)).toBe(false);
    expect(bledAfterYear([back(40), back(500)], TODAY)).toBe(false);
    expect(bledAfterYear([TODAY], TODAY)).toBe(false);
    expect(bledAfterYear([], TODAY)).toBe(false);
  });
});
