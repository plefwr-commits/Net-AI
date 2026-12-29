import { stepTimerSeconds } from '@core/chef.ts';
import { setContentLanguage } from '@core/contentLanguage.ts';
import { STEP_KINDS, stepKind, stepParts } from '@core/cookStep.ts';
import { FAMILY_DINNERS } from '@core/familyDinners.ts';
import { CRAVINGS } from '@core/flips.ts';
import { HOUSE_DISHES } from '@core/recipes.ts';

/** Every step in the app's own recipes, in the order they're written. */
const steps = () => [...CRAVINGS.flatMap((c) => c.flips.flatMap((f) => f.recipe.steps)), ...[...HOUSE_DISHES, ...FAMILY_DINNERS].flatMap((r) => r.steps)];
const english = steps();
setContentLanguage('es');
const spanish = steps();
setContentLanguage('en');

describe('what a step asks for', () => {
  it.each([
    ['Heat the oven to 425°F (220°C).', 'oven'],
    ['Air-fry at 400°F (200°C) for 12 minutes.', 'oven'],
    ['Cook the turkey in a hot pan for 3 minutes a side.', 'pan'],
    ['Simmer 15 minutes.', 'pot'],
    ['Whisk the egg with the oats.', 'mix'],
    ['Slice the cucumber.', 'chop'],
    ['Blend until smooth.', 'blend'],
    ['Freeze for 2 hours.', 'chill'],
    ['Let it rest 5 minutes.', 'rest'],
    ['Hornea a 425°F (220°C) de 8 a 10 minutos.', 'oven'],
    ['Licúa todo hasta que quede cremoso.', 'blend'],
    ['Pica la cebolla.', 'chop'],
    ['Something nobody wrote a rule for', 'serve'],
  ])('%s: %s', (step, kind) => {
    expect(stepKind(step)).toBe(kind);
  });

  it('knows nearly every step of our own recipes, in both languages', () => {
    expect(spanish).toHaveLength(english.length);
    expect(spanish[0]).not.toBe(english[0]);
    for (const list of [english, spanish]) {
      for (const step of list) expect(STEP_KINDS).toContain(stepKind(step));
    }
    // The same step gets the same picture in Spanish, but for a few that do two things at once.
    const differ = english.filter((step, i) => stepKind(step) !== stepKind(spanish[i]));
    expect(differ.length / english.length).toBeLessThan(0.12);
  });
});

describe('the times and heats in a step', () => {
  it('marks them, and the pieces put together are the step', () => {
    expect(stepParts('Bake at 425°F (220°C) for 8 to 10 minutes, then slice.').filter((p) => p.mark).map((p) => p.text)).toEqual(['425°F (220°C)', '8 to 10 minutes']);
    expect(stepParts('Slice it.')).toEqual([{ text: 'Slice it.', mark: false }]);
    for (const step of [...english, ...spanish]) expect(stepParts(step).map((p) => p.text).join('')).toBe(step);
  });

  it('gives a Spanish step the same timer as the English one', () => {
    expect(stepTimerSeconds('Hornea de 8 a 10 minutos, hasta que burbujee.')).toBe(480);
    expect(stepTimerSeconds('Refrigera 2 horas.')).toBe(7200);
    expect(stepTimerSeconds('Calienta 30 segundos.')).toBe(30);
    const timed = english.filter((step) => stepTimerSeconds(step) !== null);
    expect(timed.length).toBeGreaterThan(50);
    english.forEach((step, i) => expect([spanish[i], stepTimerSeconds(spanish[i])]).toEqual([spanish[i], stepTimerSeconds(step)]));
  });
});
