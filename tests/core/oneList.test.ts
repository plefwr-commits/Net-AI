// The food for a few days as one list: amounts add up the way a person would
// write them, nothing is lost, and what it can't read stays as it was.

import { setContentLanguage } from '@core/contentLanguage.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { oneList } from '@core/oneList.ts';
import { HOUSE_DISHES } from '@core/recipes.ts';

afterEach(() => setContentLanguage('en'));

describe('one list for a few days', () => {
  it('adds up what several plates ask for, in amounts a store sells', () => {
    expect(oneList(['1 tbsp olive oil', '3 tsp olive oil', '1/2 cup spinach', '2 cups spinach', '5 oz chicken breast', '11 oz chicken breast, cubed'], 'en')).toEqual(['2 tbsp olive oil', '2 1/2 cups spinach', '1 lb chicken breast']);
    // A quarter of a cucumber is still a cucumber.
    expect(oneList(['1/4 cucumber, sliced', '1/2 cucumber'], 'en')).toEqual(['1 cucumber']);
    expect(oneList(['Sliced cucumber', '1/2 cucumber'], 'en')).toEqual(['1 cucumber']);
    expect(oneList(['2 eggs', '1 egg', '2 hard-boiled eggs'], 'en')).toEqual(['5 eggs']);
    expect(oneList(['1 slice whole-grain toast', '2 slices whole-grain bread'], 'en')).toEqual(['3 slices whole-grain bread']);
  });

  it('does the same in Spanish', () => {
    expect(oneList(['1 cda de aceite de oliva', '3 cdtas de aceite de oliva', '2 huevos', '1 huevo'], 'es')).toEqual(['2 cdas de aceite de oliva', '3 huevos']);
    expect(oneList(['1/4 pepino en rodajas', '1/2 pepino'], 'es')).toEqual(['1 pepino']);
  });

  it('keeps a line it cannot read once, the way it was written, and leaves out water', () => {
    expect(oneList(['Carrot and celery sticks', 'Carrot and celery sticks', 'a pinch of something', '1 cup water'], 'en')).toEqual(['Carrot and celery sticks', 'a pinch of something']);
    expect(oneList([], 'en')).toEqual([]);
  });

  it.each(['en', 'es'] as const)('has every ingredient of every dish of ours on it, once (%s)', (language) => {
    setContentLanguage(language);
    const lines = [...HOUSE_DISHES, ...FAMILY_DINNERS].flatMap((r) => r.ingredients);
    const list = oneList(lines, language);
    expect(new Set(list).size).toBe(list.length);
    // Shopping for it all at once says each food a single time.
    expect(list.length).toBeLessThan(new Set(lines).size);
    // Putting the finished list through again changes nothing, so a second trip adds up right.
    expect(oneList(list, language)).toEqual(list);
    for (const line of list) expect(line).not.toMatch(/NaN|undefined|Infinity|^0 /);
  });
});
