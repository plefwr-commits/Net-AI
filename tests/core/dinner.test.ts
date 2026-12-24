import { setContentLanguage } from '@core/contentLanguage.ts';
import { addDays } from '@core/days.ts';
import {
  asksDinner,
  besidesPicky,
  clashWith,
  cleanDinner,
  cutsFor,
  type DinnerAsk,
  type DinnerPick,
  dinnerApplies,
  dinnerNamed,
  DINNERS,
  dinnersFor,
  EMPTY_DINNER,
  factsOf,
  fitsSpeed,
  hasAtHome,
  keeps,
  mainOf,
  NEW_TABLE,
  nextDinner,
  type Night,
  platesFor,
  QUICK_MINUTES,
  rankDinners,
  speedsFor,
  spreadOut,
  SURE_FOODS,
  sureThing,
  type Table,
  thingKey,
  thingsFor,
  tipsFor,
  tonightOf,
  withHave,
  withNight,
} from '@core/dinner.ts';
import { canSize, kitchenNumber, sizedLine } from '@core/dinnerAmounts.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { AVOIDS, DIETS, suitsDiet } from '@core/personal.ts';
import { needsNoHeat, recipeEnglish, type RecipePrefs, RECIPES } from '@core/recipes.ts';

const TODAY = '2026-12-24';
const prefs: RecipePrefs = { diet: 'any', avoid: [], focus: null, practices: [], kitchens: [], likes: [] };
const table = (over: Partial<Table> = {}): Table => ({ ...NEW_TABLE, kids: 2, ...over });
const ask = (over: Partial<DinnerAsk> = {}): DinnerAsk => ({ table: table(), prefs, needs: [], short: [], nights: [], today: TODAY, speed: 'any', ...over });
const byKey = (key: string) => DINNERS.find((r) => r.key === key)!;

/** What she's given, night after night, when she takes the first pick. */
function weeks(days: number, over: Partial<DinnerAsk> = {}): string[] {
  let nights: Night[] = [];
  return Array.from({ length: days }, (_, i) => {
    const today = addDays(TODAY, i);
    const { recipe } = rankDinners(ask({ ...over, today, nights }))[0];
    nights = withNight(nights, { date: today, key: recipe.key });
    return recipe.key;
  });
}

afterEach(() => setContentLanguage('en'));

describe('the dinners', () => {
  it('are built-in recipes for lunch or dinner, plus six families know, each with what it is for a child', () => {
    expect(FAMILY_DINNERS).toHaveLength(6);
    expect(new Set(DINNERS.map((r) => r.key)).size).toBe(DINNERS.length);
    for (const r of DINNERS) {
      expect(['lunch', 'dinner']).toContain(r.meal);
      expect([r.key, mainOf(r) !== null]).toEqual([r.key, true]);
      for (const f of factsOf(r.key).has) expect(SURE_FOODS).toContain(f);
    }
    // The family dinners stay out of the library everyone else sees.
    expect(RECIPES.some((r) => FAMILY_DINNERS.some((f) => f.key === r.key))).toBe(false);
  });

  it('really hold the food a child knows', () => {
    const words: Record<string, RegExp> = {
      pasta: /pasta|spaghetti|noodles/, rice: /rice/, bread: /bread|tortilla|wrap|pita|naan|toast/, potato: /potato/, eggs: /egg/, cheese: /cheddar|cheese/, yogurt: /yogurt/, chicken: /chicken/, beans: /beans|lentils|chickpeas/, fruit: /fruit/, crunchy: /carrot|cucumber/,
    };
    for (const r of DINNERS) for (const f of factsOf(r.key).has) expect([r.key, f, words[f].test(recipeEnglish(r).toLowerCase())]).toEqual([r.key, f, true]);
  });

  it('are found by name in either language', () => {
    const names = DINNERS.map((r) => r.name);
    setContentLanguage('es');
    DINNERS.forEach((r, i) => {
      expect(dinnerNamed(names[i])?.key).toBe(r.key);
      expect(dinnerNamed(`  ${r.name.toUpperCase()} `)?.key).toBe(r.key);
      expect(r.name).not.toBe(names[i]);
    });
    expect(dinnerNamed("Grandma's rice")).toBeNull();
  });
});

describe('the amounts', () => {
  it('are exactly as written for one', () => {
    for (const r of DINNERS) expect(thingsFor(r, 1).map((t) => t.line)).toEqual(r.ingredients);
  });

  it('grow with the table, for every line, in both languages', () => {
    for (const language of ['en', 'es'] as const) {
      setContentLanguage(language);
      for (const r of DINNERS) {
        const lines = thingsFor(r, 4).map((t) => t.line);
        r.ingredients.forEach((line, i) => {
          // One bay leaf is enough for a pot for four.
          if (canSize(line, language) && !/bay leaf|laurel/.test(line)) expect([line, lines[i] !== line]).toEqual([line, true]);
          else expect(lines[i]).toBe(line);
          expect(lines[i]).not.toMatch(/undefined|NaN|\d\.\d{2,}/);
        });
      }
    }
  });

  it('read the way a kitchen says them', () => {
    expect(sizedLine('5 oz chicken breast, sliced', 4, 'en')).toBe('1 1/4 lb chicken breast, sliced');
    expect(sizedLine('1 tsp olive oil', 3, 'en')).toBe('1 tbsp olive oil');
    expect(sizedLine('1 clove garlic', 3, 'en')).toBe('3 cloves garlic');
    expect(sizedLine('Garlic powder', 4, 'en')).toBe('Garlic powder');
    expect(kitchenNumber(1.5)).toBe('1 1/2');
  });

  it('count a child as half a plate', () => {
    expect(platesFor({ grownups: 2, kids: 1 })).toBe(2.5);
    expect(platesFor({ grownups: 1, kids: 0 })).toBe(1);
  });
});

describe('deciding', () => {
  it('leaves out what anyone at the table cannot have, and what she leaves out herself', () => {
    for (const avoid of AVOIDS) {
      for (const p of rankDinners(ask({ table: table({ avoid: [avoid] }) }))) expect(p.recipe.contains).not.toContain(avoid);
      for (const p of rankDinners(ask({ prefs: { ...prefs, avoid: [avoid] } }))) expect(p.recipe.contains).not.toContain(avoid);
    }
    for (const p of rankDinners(ask({ table: table({ noMeat: true }) }))) expect(suitsDiet(p.recipe.diet, 'pescatarian')).toBe(true);
    for (const diet of DIETS) for (const p of rankDinners(ask({ prefs: { ...prefs, diet } }))) expect(suitsDiet(p.recipe.diet, diet)).toBe(true);
  });

  it('has a dinner for a table that leaves out everything', () => {
    const strict = table({ avoid: [...AVOIDS], noMeat: true });
    expect(rankDinners(ask({ table: strict })).length).toBeGreaterThan(0);
    expect(speedsFor(prefs, strict)).toEqual(['any']);
  });

  it('only suggests what is safe while pregnant', () => {
    const all = dinnersFor(prefs, table()).length;
    const safe = dinnersFor({ ...prefs, expecting: true }, table());
    expect(safe.length).toBeLessThan(all);
    expect(safe.map((r) => r.key)).not.toContain('shrimp-ceviche-tostadas');
  });

  it('does not come back to the same dinner for two weeks, or serve the same thing two nights running', () => {
    for (const over of [{}, { table: table({ kids: 0 }) }, { table: table({ picky: true, sure: ['pasta', 'chicken'] }) }] as Partial<DinnerAsk>[]) {
      const fortnight = weeks(14, over);
      expect(new Set(fortnight).size).toBeGreaterThanOrEqual(12);
      for (let i = 1; i < 14; i++) expect(fortnight[i]).not.toBe(fortnight[i - 1]);
    }
  });

  it('leans to what children know when one is picky', () => {
    const easy = (over: Partial<Table>) => weeks(7, { table: table(over) }).reduce((n, key) => n + factsOf(key).easy, 0) / 7;
    expect(easy({ picky: true, sure: ['pasta', 'eggs'] })).toBeGreaterThan(2);
    expect(easy({ picky: true })).toBeGreaterThan(easy({ kids: 0 }));
  });

  it('answers her day, and says so', () => {
    const tired = rankDinners(ask({ table: table({ kids: 0 }), needs: ['energy'] }))[0];
    expect(tired.why).toBe('energy');
    expect(rankDinners(ask({ needs: ['good'] }))[0].why).toBeNull();
    // An upset tummy gets nothing spicy or heavy.
    for (const { recipe } of rankDinners(ask({ needs: ['gut'] }))) expect(recipeEnglish(recipe).toLowerCase()).not.toMatch(/\b(gochujang|sriracha|jalapeno|jerk|curry|salsa|black beans)\b/);
  });

  it('keeps to the tempo, and only offers one with a choice', () => {
    for (const { recipe } of rankDinners(ask({ speed: 'quick' }))) expect(recipe.minutes).toBeLessThanOrEqual(QUICK_MINUTES);
    for (const { recipe } of rankDinners(ask({ speed: 'cold' }))) expect(needsNoHeat(recipe)).toBe(true);
    expect(speedsFor(prefs, table())).toEqual(['any', 'quick', 'cold']);
    expect(fitsSpeed(byKey('sheet-pan-fajitas'), 'quick')).toBe(false);
  });

  it('gives the same answer all day, and another one on "Something else", all the way round', () => {
    const ranked = rankDinners(ask());
    expect(rankDinners(ask()).map((p) => p.recipe.key)).toEqual(ranked.map((p) => p.recipe.key));
    const seen: string[] = [];
    let now: string | null = null;
    for (let i = 0; i < ranked.length; i++) {
      const next: DinnerPick = nextDinner(ranked, seen, now)!;
      expect(seen).not.toContain(next.recipe.key);
      now = next.recipe.key;
      seen.push(now);
    }
    expect(nextDinner(ranked, seen, now)?.recipe.key).toBe(ranked[0].recipe.key);
    expect(nextDinner([], seen)).toBeNull();
  });

  it('does not pick what is planned later in the week', () => {
    const first = rankDinners(ask())[0].recipe;
    expect(rankDinners(ask({ planned: [first.name] }))[0].recipe.key).not.toBe(first.key);
  });

  it('spreads a week so the same main thing rarely comes twice running', () => {
    const order = spreadOut(rankDinners(ask())).slice(0, 7);
    expect(new Set(order.map((r) => r.key)).size).toBe(7);
    for (let i = 1; i < 7; i++) expect(mainOf(order[i])).not.toBe(mainOf(order[i - 1]));
    expect(spreadOut(rankDinners(ask()))).toHaveLength(rankDinners(ask()).length);
  });

  it('says what is in a planned dish that someone cannot have', () => {
    const salmon = byKey('sheet-pan-salmon');
    expect(clashWith(salmon, prefs, table({ avoid: ['fish'] }))).toBe('fish');
    expect(clashWith(byKey('beef-tacos'), prefs, table({ noMeat: true }))).toBe('meat');
    expect(clashWith(salmon, prefs, table({ noMeat: true }))).toBeNull();
    expect(clashWith(salmon, prefs, table())).toBeNull();
  });

  it('is for women, anyone who would rather not say, and anyone who turned the check-in on', () => {
    expect(dinnerApplies('female', false)).toBe(true);
    expect(dinnerApplies('prefer_not_to_say', false)).toBe(true);
    expect(dinnerApplies('male', false)).toBe(false);
    expect(dinnerApplies('male', true)).toBe(true);
  });
});

describe('what is at home', () => {
  it('calls a thing the same whatever the amount, and in Spanish too', () => {
    expect(thingKey('2 cloves garlic, smashed')).toBe('garlic');
    expect(thingKey('1 1/2 tbsp olive oil')).toBe('olive oil');
    const english = DINNERS.map((r) => thingsFor(r, 3).map((t) => t.key));
    setContentLanguage('es');
    expect(DINNERS.map((r) => thingsFor(r, 3).map((t) => t.key))).toEqual(english);
    for (const keys of english) expect(new Set(keys).size).toBe(keys.length);
  });

  it('remembers oils, spices and dry goods, and not what gets used up', () => {
    for (const key of ['olive oil', 'chili powder', 'soy sauce', 'spaghetti', 'quinoa']) expect([key, keeps(key)]).toEqual([key, true]);
    for (const key of ['chicken breast', 'black beans', 'eggs', 'lemon', 'spinach', 'greek yogurt']) expect([key, keeps(key)]).toEqual([key, false]);
    let record = withHave(EMPTY_DINNER, TODAY, 'olive oil', true);
    record = withHave(record, TODAY, 'eggs', true);
    expect([hasAtHome(record, TODAY, 'olive oil'), hasAtHome(record, TODAY, 'eggs')]).toEqual([true, true]);
    const tomorrow = addDays(TODAY, 1);
    expect([hasAtHome(record, tomorrow, 'olive oil'), hasAtHome(record, tomorrow, 'eggs')]).toEqual([true, false]);
    record = withHave(record, tomorrow, 'olive oil', false);
    expect(hasAtHome(record, tomorrow, 'olive oil')).toBe(false);
  });
});

describe('the child’s plate', () => {
  it('has a food they know, in the dish or next to it, that suits every allergy', () => {
    const spaghetti = byKey('turkey-meatball-spaghetti');
    expect(sureThing(spaghetti, table({ sure: ['pasta', 'fruit'] }), prefs, TODAY)).toEqual({ food: 'pasta', inDish: true });
    expect(sureThing(byKey('beef-tacos'), table({ sure: ['fruit'] }), prefs, TODAY)).toEqual({ food: 'fruit', inDish: false });
    expect(sureThing(spaghetti, table(), prefs, TODAY)).toBeNull();
    expect(sureThing(null, table({ sure: ['cheese'], avoid: ['dairy'] }), prefs, TODAY)).toBeNull();
    expect(sureThing(null, table({ sure: ['bread'] }), { ...prefs, avoid: ['gluten'] }, TODAY)).toBeNull();
  });

  it('says what to cut for ages 1 to 3 wherever it matters', () => {
    for (const r of DINNERS) {
      const text = r.ingredients.join(' ').toLowerCase();
      const cuts = cutsFor(r);
      if (/cherry tomatoes/.test(text)) expect(cuts).toContain('tomatoes');
      if (/salmon|tuna/.test(text)) expect(cuts).toContain('bones');
      if (/chickpeas|edamame|black beans|white beans|kidney beans/.test(text)) expect(cuts).toContain('round');
      if (/peanut butter/.test(text)) expect(cuts).toContain('peanut');
      if (/pumpkin seeds/.test(text)) expect(cuts).toContain('seeds');
      if (/carrot|cucumber|celery/.test(text)) expect(cuts).toContain('hard');
      expect(cuts.length).toBeLessThanOrEqual(3);
    }
  });
});

describe('good to know', () => {
  it('gives the safe temperature wherever meat goes in raw, and what keeps, always', () => {
    for (const r of DINNERS) {
      const tips = tipsFor(r, 4);
      expect(tips.at(-1)).toBe('keep');
      const text = r.ingredients.join(' ').toLowerCase();
      if (/ground beef|lean beef/.test(text)) expect([r.key, tips.includes('beef')]).toEqual([r.key, true]);
      if (/chicken (breast|thighs)/.test(text) && !/cooked chicken/.test(text)) expect([r.key, tips.includes('poultry')]).toEqual([r.key, true]);
    }
    expect(tipsFor(byKey('chickpea-tofu-masala'), 5)).not.toContain('twoRounds');
    expect(tipsFor(byKey('chicken-stir-fry'), 2)).not.toContain('twoRounds');
    expect(tipsFor(byKey('chicken-stir-fry'), 4)).toEqual(['rice', 'twoRounds', 'poultry', 'keep']);
  });
});

describe('asked in words', () => {
  it('knows the two questions, in both languages', () => {
    for (const q of ["What's for dinner?", 'what should I make for dinner tonight', 'dinner ideas for the family', 'What can I cook for my kids tonight', 'what do we feed the kids for dinner', 'qué hago de cenar', '¿Qué hay de cena?', '¿qué cenamos hoy?']) expect([q, asksDinner(q)]).toEqual([q, 'dinner']);
    for (const q of ["my kid won't eat anything", 'My son is so picky', 'my toddler only eats pasta', "my son hasn't eaten in two days", 'mi hijo no quiere comer nada', 'mis niños son quisquillosos']) expect([q, asksDinner(q)]).toEqual([q, 'picky']);
    for (const q of ['I ate dinner', 'how much protein is in dinner', "I don't eat meat", 'my family is great', 'cené pollo', "I won't eat anything today"]) expect([q, asksDinner(q)]).toEqual([q, null]);
  });
});

describe('a child who is not eating', () => {
  it('keeps the rest of the message, as it was written', () => {
    expect(besidesPicky("My kid won't eat and I haven't eaten in 3 days")).toBe("and I haven't eaten in 3 days");
    expect(besidesPicky('Mi hija no quiere comer y yo tampoco sé qué hacer')).toBe('Mi y yo tampoco sé qué hacer');
    expect(besidesPicky("I haven't eaten in 3 days")).toBeNull();
  });
});

describe('what is kept', () => {
  it('reads back what it saved, and mends anything broken', () => {
    const record = { table: table({ small: true, picky: true, sure: ['rice'], avoid: ['nuts'] }), staples: ['olive oil'], nights: [{ date: TODAY, key: 'beef-tacos' }], tonight: { date: TODAY, speed: 'quick' as const, seen: ['beef-tacos'], have: ['eggs'], off: false } };
    expect(cleanDinner(JSON.parse(JSON.stringify(record)))).toEqual(record);
    expect(cleanDinner(null)).toEqual(EMPTY_DINNER);
    expect(cleanDinner({ table: { grownups: 99, kids: -3, small: true, sure: ['x'], avoid: ['y'] }, staples: [1], nights: [null, { date: 'soon', key: 'x' }], tonight: { date: 5 } })).toEqual({ table: { grownups: 8, kids: 0, small: false, picky: false, sure: [], avoid: [], noMeat: false }, staples: [], nights: [], tonight: null });
    // Something a child eats that someone is allergic to isn't on the table.
    expect(cleanDinner({ table: { ...table(), sure: ['cheese', 'rice'], avoid: ['dairy'] } }).table?.sure).toEqual(['rice']);
  });

  it('starts a new day with the same table and nothing else decided', () => {
    const record = { ...EMPTY_DINNER, tonight: { date: TODAY, speed: 'cold' as const, seen: ['a'], have: ['b'], off: true } };
    expect(tonightOf(record, TODAY).off).toBe(true);
    expect(tonightOf(record, addDays(TODAY, 1))).toEqual({ date: addDays(TODAY, 1), speed: 'any', seen: [], have: [], off: false });
    expect(withNight([{ date: TODAY, key: 'a' }, { date: addDays(TODAY, -40), key: 'old' }], { date: TODAY, key: 'b' })).toEqual([{ date: TODAY, key: 'b' }]);
  });
});
