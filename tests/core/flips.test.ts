import { findBannedAiPhrase } from '@core/aiText.ts';
import { APP_BANNED_WORDS } from '@core/coach.ts';
import { collectionTotals, CRAVINGS, cravingProgress, matchCraving, suitableFlips } from '@core/flips.ts';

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
    // Stage 53 part 3: cravings from the world's kitchens.
    expect(matchCraving('tonkotsu ramen')?.key).toBe('ramen');
    expect(matchCraving('pho')?.key).toBe('ramen');
    expect(matchCraving('General Tso’s chicken')?.key).toBe('orange-chicken');
    expect(matchCraving('shrimp fried rice')?.key).toBe('orange-chicken');
    expect(matchCraving('chicken tikka masala')?.key).toBe('curry');
    expect(matchCraving('garlic naan')?.key).toBe('curry');
    expect(matchCraving('beef empanadas')?.key).toBe('empanadas');
    expect(matchCraving('samosas')?.key).toBe('empanadas');
    expect(matchCraving('pad see ew')?.key).toBe('pad-thai');
    expect(matchCraving('a chicken shawarma')?.key).toBe('gyro');
    expect(matchCraving('halal cart chicken over rice')?.key).toBe('gyro');
    expect(matchCraving('chicken wings')?.key).toBe('fried-chicken');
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

  it('counts a craving as mastered once every flip that suits the eating style is made', () => {
    const pizza = CRAVINGS.find((c) => c.key === 'pizza');
    if (!pizza) throw new Error('pizza missing');
    expect(cravingProgress(pizza, new Set([0, 2]), 'any', [])).toEqual({ made: 2, total: 3, mastered: false });
    expect(cravingProgress(pizza, new Set([0, 1, 2]), 'any', [])).toEqual({ made: 3, total: 3, mastered: true });
    // Vegetarian: only the tofu flip suits, so making it masters pizza; a meat flip made before doesn't count.
    expect(cravingProgress(pizza, new Set([0, 2]), 'vegetarian', [])).toEqual({ made: 1, total: 1, mastered: true });
    expect(cravingProgress(pizza, undefined, 'any', ['gluten'])).toEqual({ made: 0, total: 0, mastered: false });
  });

  it('totals the whole collection', () => {
    const all = collectionTotals(new Map(), 'any', []);
    expect(all).toEqual({ made: 0, total: CRAVINGS.length * 3, mastered: 0 });
    const some = collectionTotals(new Map([['pizza', new Set([0, 1, 2])], ['burger', new Set([1])]]), 'any', []);
    expect(some).toEqual({ made: 4, total: CRAVINGS.length * 3, mastered: 1 });
  });
});
