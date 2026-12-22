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
import { NOT_EXPECTING, RECIPES, type RecipePrefs, recipesFor } from '@core/recipes.ts';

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
          for (const key of keys) expect(recipesFor(meal, prefs).some((r) => r.key === key)).toBe(true);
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
