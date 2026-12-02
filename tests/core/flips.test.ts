import { findBannedAiPhrase } from '@core/aiText.ts';
import { APP_BANNED_WORDS } from '@core/coach.ts';
import { CRAVINGS, matchCraving, suitableFlips } from '@core/flips.ts';

describe('built-in Craving Flips', () => {
  it('has a dozen-plus cravings, each with a unique key, an emoji and three complete flips', () => {
    expect(CRAVINGS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(CRAVINGS.map((c) => c.key)).size).toBe(CRAVINGS.length);
    for (const c of CRAVINGS) {
      expect(c.emoji.length).toBeGreaterThan(0);
      expect(c.flips).toHaveLength(3);
      for (const f of c.flips) {
        expect(f.name.length).toBeGreaterThan(0);
        expect(f.portion.length).toBeGreaterThan(0);
        expect(f.recipe.ingredients.length).toBeGreaterThanOrEqual(1);
        expect(f.recipe.steps.length).toBeGreaterThanOrEqual(1);
        expect(f.recipe.steps.length).toBeLessThanOrEqual(6);
      }
    }
  });

  it('only flips up: every flip has more protein or more fiber than the craving, and says so truthfully', () => {
    for (const c of CRAVINGS) {
      for (const f of c.flips) {
        const protein = f.protein_g - c.original.protein_g;
        const fiber = f.fiber_g - c.original.fiber_g;
        expect({ craving: c.key, flip: f.name, better: protein >= 2 || fiber >= 2 }).toEqual({ craving: c.key, flip: f.name, better: true });
        // The gain line's first number is the real protein (or fiber) gain.
        const claimed = /^\+(\d+)g (protein|fiber)/.exec(f.gain_line);
        expect(claimed).not.toBeNull();
        const real = claimed?.[2] === 'protein' ? protein : fiber;
        expect({ flip: f.name, claimed: Number(claimed?.[1]) }).toEqual({ flip: f.name, claimed: real });
      }
    }
  });

  it('has believable numbers: protein calories fit inside the calories', () => {
    for (const c of [...CRAVINGS.map((x) => x.original), ...CRAVINGS.flatMap((x) => x.flips)]) {
      expect(c.calories).toBeGreaterThanOrEqual(100);
      expect(c.calories).toBeLessThanOrEqual(1200);
      expect(c.protein_g * 4).toBeLessThan(c.calories);
    }
  });

  it('never uses the banned words or phrases', () => {
    const text = CRAVINGS.flatMap((c) => [c.label, c.original.name, ...c.flips.flatMap((f) => [f.name, f.gain_line, ...f.recipe.ingredients, ...f.recipe.steps])]);
    expect(text.filter((t) => APP_BANNED_WORDS.test(t) || findBannedAiPhrase(t) !== null)).toEqual([]);
  });

  it('matches typed cravings to a built-in one', () => {
    expect(matchCraving('Pepperoni pizza')?.key).toBe('pizza');
    expect(matchCraving('a Big Mac')?.key).toBe('burger');
    expect(matchCraving('mac n cheese')?.key).toBe('mac');
    expect(matchCraving('chicken nuggets')?.key).toBe('fried-chicken');
    expect(matchCraving('Ben & Jerry’s ice cream')?.key).toBe('ice-cream');
    expect(matchCraving('brownies')?.key).toBe('cake');
    expect(matchCraving('waffles')?.key).toBe('pancakes');
    expect(matchCraving('mango sticky rice')).toBeNull();
    expect(matchCraving('p')).toBeNull();
  });

  it('shows only the flips that suit the eating style, keeping their saved index', () => {
    const pizza = CRAVINGS.find((c) => c.key === 'pizza');
    if (!pizza) throw new Error('pizza missing');
    expect(suitableFlips(pizza, 'any', [])).toEqual([0, 1, 2]);
    expect(suitableFlips(pizza, 'vegetarian', [])).toEqual([2]);
    expect(suitableFlips(pizza, 'vegan', [])).toEqual([2]);
    expect(suitableFlips(pizza, 'any', ['nuts'])).toEqual([1, 2]);
    expect(suitableFlips(pizza, 'any', ['gluten'])).toEqual([]);
  });

  it('has a vegetarian and a vegan flip for every craving, so every eating style gets real flips', () => {
    expect(CRAVINGS.filter((c) => suitableFlips(c, 'vegetarian', []).length === 0).map((c) => c.key)).toEqual([]);
    expect(CRAVINGS.filter((c) => suitableFlips(c, 'vegan', []).length === 0).map((c) => c.key)).toEqual([]);
  });
});
