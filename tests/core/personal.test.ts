import { cleanAvoids, cleanName, eatingPromptLines, EXPECTING_PROMPT, isDiet, isFocus, partOfDay, suitsDiet, withName } from '@core/personal.ts';
import { MEAL_KINDS } from '@core/aiSchemas.ts';
import { DIETS } from '@core/personal.ts';
import { pickReason, recipesFor, startIndex } from '@core/recipes.ts';

describe('Make it yours', () => {
  it('keeps a first name tidy, and nothing typed is no name', () => {
    expect(cleanName('  Sam   Lee ')).toBe('Sam Lee');
    expect(cleanName('   ')).toBeNull();
    expect(cleanName(undefined)).toBeNull();
    expect(cleanName('x'.repeat(60))).toHaveLength(40);
  });

  it('reads only known focuses, diets and foods to avoid', () => {
    expect(isFocus('strength')).toBe(true);
    expect(isFocus('abs')).toBe(false);
    expect(isDiet('vegan')).toBe(true);
    expect(isDiet('keto')).toBe(false);
    expect(cleanAvoids(['soy', 'cats', 'dairy'])).toEqual(['dairy', 'soy']);
    expect(cleanAvoids(null)).toEqual([]);
  });

  it('a dish suits a diet when it is the same or stricter', () => {
    expect(suitsDiet('vegan', 'vegetarian')).toBe(true);
    expect(suitsDiet('vegetarian', 'vegan')).toBe(false);
    expect(suitsDiet('pescatarian', 'any')).toBe(true);
    expect(suitsDiet('any', 'pescatarian')).toBe(false);
  });

  it('tells the AI the eating style and focus, and says nothing when there is nothing to say', () => {
    expect(eatingPromptLines({ diet: 'vegan', avoid: ['soy'], focus: 'energy' })).toEqual([
      'They eat vegan: every suggestion must be vegan.',
      'Never include: soy.',
      'What matters most to them: energy.',
    ]);
    expect(eatingPromptLines({ diet: 'any', avoid: [], focus: null })).toEqual([]);
    expect(eatingPromptLines(null)).toEqual([]);
    // Better help 3: whatever suggests food knows what isn't safe in pregnancy.
    expect(eatingPromptLines({ diet: 'any', avoid: [], focus: null, expecting: true })).toEqual([EXPECTING_PROMPT]);
    expect(eatingPromptLines({ diet: 'any', avoid: [], focus: null, expecting: false })).toEqual([]);
  });

  it('greets by the time of day (app minutes run past midnight until 2am)', () => {
    expect(partOfDay(8 * 60)).toBe('morning');
    expect(partOfDay(13 * 60)).toBe('afternoon');
    expect(partOfDay(19 * 60)).toBe('evening');
    expect(partOfDay(23 * 60)).toBe('night');
    expect(partOfDay(24 * 60 + 60)).toBe('night'); // 1am
  });

  it('puts the name in a celebration', () => {
    expect(withName('New personal best!', 'Sam')).toBe('New personal best, Sam!');
    expect(withName('Level 4', 'Sam')).toBe('Level 4, Sam!');
    expect(withName('Level 4', null)).toBe('Level 4');
  });
});

describe('recipes for you', () => {
  it('every meal has at least two recipes for every diet', () => {
    for (const diet of DIETS) for (const meal of MEAL_KINDS) expect(recipesFor(meal, { diet, avoid: [], focus: null }).length).toBeGreaterThanOrEqual(2);
  });

  it('follows the diet and leaves out what they avoid', () => {
    const vegan = recipesFor('dinner', { diet: 'vegan', avoid: [], focus: null });
    expect(vegan.every((r) => r.diet === 'vegan')).toBe(true);
    const noGluten = recipesFor('lunch', { diet: 'any', avoid: ['gluten', 'dairy'], focus: null });
    expect(noGluten.length).toBeGreaterThan(0);
    expect(noGluten.some((r) => r.contains.includes('gluten') || r.contains.includes('dairy'))).toBe(false);
  });

  it('puts first what matters to them, and says why', () => {
    const strong = recipesFor('lunch', { diet: 'any', avoid: [], focus: 'strength' });
    expect(strong.map((r) => r.proteinG)).toEqual([...strong.map((r) => r.proteinG)].sort((a, b) => b - a));
    const quick = recipesFor('dinner', { diet: 'any', avoid: [], focus: 'energy' });
    expect(quick[0].minutes).toBe(Math.min(...quick.map((r) => r.minutes)));
    // The day's first pick is one of the top three for the focus.
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']) expect(startIndex('lunch', d, { diet: 'any', avoid: [], focus: 'strength' })).toBeLessThan(3);
    expect(pickReason(strong[0], { diet: 'any', avoid: [], focus: 'strength' })).toEqual({ kind: 'protein', grams: strong[0].proteinG });
    expect(pickReason(strong[0], { diet: 'any', avoid: [], focus: 'health' })).toBeNull();
  });
});
