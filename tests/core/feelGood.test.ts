import { setContentLanguage } from '@core/contentLanguage.ts';
import {
  cleanFeelGoodDay,
  cleanHelpTopics,
  CRAVINGS,
  dishTags,
  FEEL_GOOD_DIMS,
  type FeelGoodDay,
  feelGoodApplies,
  feelGoodWeek,
  type FeelLevel,
  foodsForNeeds,
  HELP_TOPICS,
  helpTopicIn,
  helpTopicsFor,
  type Need,
  NEEDS,
  needsOf,
  needScore,
  roughPatch,
  TOPIC_NEEDS,
  withFeelGoodDay,
} from '@core/feelGood.ts';
import { DIETS } from '@core/personal.ts';
import { loveScore, NOT_EXPECTING, RECIPES, type RecipePrefs, recipesFor } from '@core/recipes.ts';

const anyone: RecipePrefs = { diet: 'any', avoid: [], focus: null };
const day = (over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: '2026-12-22', sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: '2026-12-22T15:00:00.000Z', ...over });
const pick = (needs: Need[], over: Partial<Parameters<typeof foodsForNeeds>[0]> = {}) =>
  foodsForNeeds({ needs, topics: [], short: [], meal: 'lunch', prefs: anyone, dayNumber: 3, count: 3, ...over });

describe('the feel-good check-in (Women part 1)', () => {
  afterEach(() => setContentLanguage('en'));

  it('starts on for women and anyone who would rather not say, and off for men', () => {
    expect(feelGoodApplies('female')).toBe(true);
    expect(feelGoodApplies('prefer_not_to_say')).toBe(true);
    expect(feelGoodApplies('male')).toBe(false);
  });

  it('offers help that fits: no cycle or perimenopause for men, no cycle while pregnant', () => {
    expect(helpTopicsFor({ sex: 'female', pregnantOrBreastfeeding: false })).toEqual([...HELP_TOPICS]);
    expect(helpTopicsFor({ sex: 'female', pregnantOrBreastfeeding: true })).toEqual(['baby', 'energy', 'calm']);
    expect(helpTopicsFor({ sex: 'male', pregnantOrBreastfeeding: false })).toEqual(['energy', 'calm']);
  });

  it('knows which page of help a message is about, in English and Spanish (Women part 6)', () => {
    const about: [string, string | null][] = [
      ['My cramps are bad today', 'cycle'],
      ['what should I eat on my period', 'cycle'],
      ['PMS is making me so hungry', 'cycle'],
      ['heavy bleeding this month', 'cycle'],
      ['mucho sangrado este mes', 'cycle'],
      ['hot flashes keep me up', 'perimenopause'],
      ['food for menopause?', 'perimenopause'],
      ["I'm pregnant, what is safe", 'baby'],
      ['snacks while breastfeeding', 'baby'],
      ["I’m always tired", 'energy'],
      ['do I get enough iron', 'energy'],
      ["I'm so stressed", 'calm'],
      ["I can’t sleep", 'calm'],
      ['tengo cólicos', 'cycle'],
      ['¿qué como con la regla?', 'cycle'],
      ['los bochornos no me dejan dormir', 'perimenopause'],
      ['estoy embarazada', 'baby'],
      ['estoy muy cansada', 'energy'],
      ['tengo mucho estrés', 'calm'],
      // Everyday words that mean something else.
      ['a baby spinach salad', null],
      ['pumping iron today', null],
      ['leg cramps', null],
      ['I get cramps when I run', null],
      ['I go long periods without a snack', null],
      ['my cycle class was hard', null],
      ['nursing school lunch ideas', null],
      ['how much protein is in eggs', null],
      ['la regla del plato', null],
      ['zanahorias baby', null],
    ];
    expect(about.map(([text]) => [text, helpTopicIn(text)])).toEqual(about);
  });

  it('drops anything off that comes back from storage', () => {
    expect(cleanFeelGoodDay(day())).toEqual(day());
    expect(cleanFeelGoodDay({ ...day(), sleep: 6 })).toBeNull();
    expect(cleanFeelGoodDay({ ...day(), date: 'today' })).toBeNull();
    expect(cleanFeelGoodDay({ ...day(), craving: 'pickles' })?.craving).toBeNull();
    expect(cleanFeelGoodDay('x')).toBeNull();
    expect(cleanHelpTopics(['calm', 'x', 'cycle'])).toEqual(['cycle', 'calm']);
    expect(cleanHelpTopics(null)).toEqual([]);
  });

  it('keeps one answer a day, the newest first, and forgets old ones', () => {
    const days = withFeelGoodDay([day({ energy: 1 }), day({ date: '2026-12-20' }), day({ date: '2026-09-01' })], day({ energy: 5 }), '2026-09-23');
    expect(days.map((d) => [d.date, d.energy])).toEqual([
      ['2026-12-22', 5],
      ['2026-12-20', 4],
    ]);
  });

  it('names the lowest answer first, then the craving, and a good day needs nothing', () => {
    expect(needsOf(null)).toEqual(['good']);
    expect(needsOf(day())).toEqual(['good']);
    expect(needsOf(day({ energy: 2, mood: 1 }))).toEqual(['mood', 'energy']);
    expect(needsOf(day({ energy: 2, gut: 2, sleep: 2, craving: 'sweet' }))).toEqual(['gut', 'sleep', 'energy', 'sweet']);
    expect(needsOf(day({ craving: 'fresh' }))).toEqual(['fresh']);
  });

  it('puts the body first, then the answers, and the time of the month last (Better help 1)', () => {
    expect(needsOf(day({ energy: 1 }), { signs: ['cramps', 'headache'], need: 'period' })).toEqual(['cramps', 'sore', 'energy', 'period']);
    // A heavy day has asked for iron already.
    expect(needsOf(day(), { signs: ['heavy'], need: 'period' })).toEqual(['heavy']);
    expect(needsOf(day({ craving: 'sweet' }), { signs: [], need: 'before' })).toEqual(['sweet', 'before']);
    expect(needsOf(null, { signs: [], need: 'before' })).toEqual(['before']);
    // With a headache, nobody is told they feel good.
    expect(needsOf(day(), { signs: ['headache'], need: null })).toEqual(['sore']);
    expect(needsOf(day(), { signs: [], need: null })).toEqual(['good']);
  });

  it('answers a period with iron, and a bloated day with nothing heavy or very salty (Better help 1)', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      expect(pick(['period'], { meal })[0].tags).toContain('iron');
      for (let n = 0; n < 7; n++) {
        const keys = pick(['bloated', 'period'], { meal, dayNumber: n }).map((p) => p.recipe.key);
        expect(keys).toHaveLength(meal === 'snack' ? 2 : 3);
        for (const bad of ['turkey-chili', 'turkey-hummus-wrap', 'smoked-salmon-bagel', 'filipino-chicken-adobo', 'sea-salt-edamame', 'lemongrass-chicken-noodles']) expect(keys).not.toContain(bad);
      }
    }
  });

  it('says quick only of the quickest there are, at dinner too', () => {
    for (const need of ['sleep', 'sore'] as const) for (let n = 0; n < 7; n++) for (const p of pick([need], { meal: 'dinner', dayNumber: n })) expect(p.recipe.minutes).toBeLessThanOrEqual(20);
  });

  it('shows the last seven days, and a way to talk to someone after four heavy ones', () => {
    const heavy = ['2026-12-22', '2026-12-21', '2026-12-19'].map((date) => day({ date, calm: 1 }));
    expect(feelGoodWeek(heavy, '2026-12-22').map((d) => (d.day ? 1 : 0))).toEqual([0, 0, 0, 1, 0, 1, 1]);
    expect(roughPatch(heavy, '2026-12-22')).toBe(false);
    expect(roughPatch([...heavy, day({ date: '2026-12-17', mood: 2 })], '2026-12-22')).toBe(true);
    // A heavy week that's over doesn't follow them around.
    expect(roughPatch([...heavy, day({ date: '2026-12-17', mood: 2 })], '2026-12-27')).toBe(false);
  });

  it('answers each need with a dish that suits it', () => {
    const [energy, sweet] = pick(['energy', 'sweet'], { meal: 'breakfast' });
    expect(energy.why).toBe('energy');
    expect(energy.tags).toContain('iron');
    expect(sweet.why).toBe('sweet');
    expect(needScore(sweet.recipe, 'sweet')).toBeGreaterThan(0);
    // A rough night never gets a project.
    expect(pick(['sleep'])[0].recipe.minutes).toBeLessThanOrEqual(10);
  });

  it('never gives an unsettled tummy a spicy or heavy dish', () => {
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      for (let n = 0; n < 14; n++) {
        const names = pick(['gut', 'energy', 'comfort'], { meal, dayNumber: n }).map((p) => p.recipe.key);
        expect(names.length).toBeGreaterThan(0);
        for (const bad of ['turkey-chili', 'gochujang-chicken-lettuce-wraps', 'jerk-chicken-rice-peas', 'black-bean-quinoa-bowl']) expect(names).not.toContain(bad);
      }
    }
  });

  it('has a dish for every need at every meal and eating style, with no repeats', () => {
    for (const diet of DIETS) {
      const prefs = { ...anyone, diet };
      for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
        for (const need of NEEDS) {
          const keys = pick([need], { meal, prefs }).map((p) => p.recipe.key);
          expect(keys.length).toBeGreaterThan(0);
          expect(new Set(keys).size).toBe(keys.length);
          // On a tender-tummy day lunch and dinner lend each other their gentle dishes, a hot day's dinner borrows lunches that need no stove,
          // and what stays down on a queasy day, is easy on heartburn, or can be held in one hand, is fine at any meal.
          const anyMeal = need === 'queasy' || need === 'heartburn' || need === 'oneHand';
          const from = anyMeal ? (['breakfast', 'lunch', 'dinner', 'snack'] as const).flatMap((kind) => recipesFor(kind, prefs)) : need === 'bloated' || need === 'gut' || need === 'hot' ? [...recipesFor(meal, prefs), ...(meal === 'lunch' || meal === 'dinner' ? [...recipesFor('lunch', prefs), ...recipesFor('dinner', prefs)] : [])] : recipesFor(meal, prefs);
          for (const key of keys) expect(from.some((r) => r.key === key)).toBe(true);
        }
      }
    }
  });

  it('answers every craving with something at any meal of the day or as a snack', () => {
    for (const craving of CRAVINGS) {
      expect(pick([craving], { meal: 'snack', count: 1 })[0].why).toBe(craving);
    }
  });

  it('brings something new tomorrow, and leans toward what they have had least of', () => {
    const byDay = new Set(Array.from({ length: 7 }, (_, n) => pick(['good'], { dayNumber: n }).map((p) => p.recipe.key).join()));
    expect(byDay.size).toBeGreaterThan(1);
    for (const p of pick(['good'], { short: ['iron'] })) expect(p.tags).toContain('iron');
  });

  it('says the same in Spanish', () => {
    const english = pick(['energy', 'sweet', 'gut']).map((p) => p.recipe.key);
    setContentLanguage('es');
    expect(pick(['energy', 'sweet', 'gut']).map((p) => p.recipe.key)).toEqual(english);
  });

  it('is quick enough to work out while a screen opens', () => {
    pick(['good']);
    const start = performance.now();
    for (let n = 0; n < 50; n++) pick([...NEEDS], { dayNumber: n });
    expect((performance.now() - start) / 50).toBeLessThan(15);
  });

  it('keeps cold deli meat, smoked fish and ceviche away from anyone expecting', () => {
    for (const key of NOT_EXPECTING) expect(RECIPES.some((r) => r.key === key)).toBe(true);
    for (const meal of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      const keys = recipesFor(meal, { ...anyone, expecting: true }).map((r) => r.key);
      expect(keys.some((k) => NOT_EXPECTING.has(k))).toBe(false);
      expect(keys.length).toBeGreaterThan(3);
    }
  });

  it('tags fiber from the ingredients, and every topic has needs to pick by', () => {
    expect(dishTags(RECIPES.find((r) => r.key === 'black-bean-quinoa-bowl')!)).toContain('fiber');
    expect(dishTags(RECIPES.find((r) => r.key === 'turkey-roll-ups')!)).toEqual(['calcium']);
    expect(Object.keys(TOPIC_NEEDS).sort()).toEqual(HELP_TOPICS.filter((t) => t !== 'cycle').sort());
    expect(FEEL_GOOD_DIMS.every((d) => ([1, 2, 3, 4, 5] as FeelLevel[]).includes(day()[d]))).toBe(true);
  });
});

describe('the kitchens and foods they love', () => {
  const loves: RecipePrefs = { ...anyone, kitchens: ['mexican', 'italian'] };
  const loved = (key: string) => {
    const r = RECIPES.find((x) => x.key === key);
    return r !== undefined && loveScore(r, loves) > 0;
  };

  it('come first when the day asks for nothing in particular', () => {
    const week = (prefs: RecipePrefs, meal: 'breakfast' | 'lunch' | 'dinner') => Array.from({ length: 14 }, (_, dayNumber) => foodsForNeeds({ needs: ['good'], topics: [], short: [], meal, prefs, dayNumber, count: 3 }).map((p) => p.recipe.key));
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      const leads = week(loves, meal).filter((keys) => loved(keys[0])).length;
      // At breakfast there may only be one or two, and those come every other day.
      expect(leads).toBeGreaterThanOrEqual(meal === 'breakfast' ? 7 : 14);
      expect(leads).toBeGreaterThan(week(anyone, meal).filter((keys) => loved(keys[0])).length);
    }
  });

  it('never push out what the day needs, and still take turns', () => {
    for (const need of ['energy', 'sleep', 'calm'] as const) {
      const first = (prefs: RecipePrefs) => foodsForNeeds({ needs: [need], topics: [], short: [], meal: 'lunch', prefs, dayNumber: 3, count: 3 })[0].recipe;
      expect(needScore(first(loves), need)).toBe(needScore(first(anyone), need));
    }
    const week = new Set(Array.from({ length: 7 }, (_, dayNumber) => foodsForNeeds({ needs: ['good'], topics: ['energy'], short: [], meal: 'dinner', prefs: loves, dayNumber, count: 3 }).map((p) => p.recipe.key)).flat());
    expect(week.size).toBeGreaterThanOrEqual(5);
  });
});
