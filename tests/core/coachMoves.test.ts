import {
  BOOSTS,
  coachInsights,
  coachMoveFor,
  coachPatterns,
  daySeed,
  fridgeItemsIn,
  fridgeItemsUsed,
  fridgeMatches,
  type Insight,
  isCoachMove,
  type LoggedMeal,
  PLATE_AIM_G,
  plateBoosts,
  plateTier,
  proteinPath,
  QUIZ_FOODS,
  QUIZ_MIN_GAP,
  QUIZ_ROUNDS,
  quizAnswer,
  quizFood,
  quizRounds,
  quizTier,
  surpriseDish,
} from '@core/coachMoves.ts';
import { addDays, isoWeekday } from '@core/days.ts';
import { type Avoid, DIETS, type Diet, suitsDiet } from '@core/personal.ts';
import { RECIPES, type RecipePrefs, recipesFor } from '@core/recipes.ts';

const anyone: RecipePrefs = { diet: 'any', avoid: [], focus: null };
const vegan: RecipePrefs = { diet: 'vegan', avoid: [], focus: null };
const recipe = (key: string) => RECIPES.find((r) => r.key === key);
const suits = (key: string, prefs: RecipePrefs) => {
  const r = recipe(key);
  return !!r && recipesFor(r.meal, prefs).some((x) => x.key === key);
};

describe('a move asked for in words', () => {
  it.each([
    ['What can I make with eggs and rice?', 'fridge'],
    ["What's in my fridge that works?", 'fridge'],
    ['Plan my day', 'plan'],
    ['How do I get there?', 'plan'],
    ['Rate my lunch', 'plate'],
    ['How was my dinner?', 'plate'],
    ['What patterns do you see?', 'noticed'],
    ['Spot anything in my logs?', 'noticed'],
    ['Quiz me!', 'quiz'],
    ["Let's play", 'quiz'],
    ['Surprise me', 'surprise'],
    ['You pick', 'surprise'],
    ['What should I eat?', null],
    ["How's my protein?", null],
  ])('%s is %s', (text, move) => {
    expect(coachMoveFor(text)).toBe(move);
  });

  it('knows its own moves', () => {
    expect(isCoachMove('quiz')).toBe(true);
    expect(isCoachMove('log')).toBe(false);
  });
});

describe('plan my day: the protein path', () => {
  it('has nothing to add once the day is there', () => {
    expect(proteinPath({ appMinutes: 900, mealMinutes: [500], proteinG: 120.4, targetG: 112, prefs: anyone })).toEqual({ fromG: 120, targetG: 112, stops: [], landsAtG: 120 });
  });

  it('maps a fresh morning across the meals ahead, the first one now', () => {
    const path = proteinPath({ appMinutes: 480, mealMinutes: [], proteinG: 0, targetG: 112, prefs: anyone });
    const slots = path.stops.map((s) => s.slot);
    expect(slots.slice(0, 3)).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(path.stops.map((s) => s.now)).toEqual(slots.map((s) => s === 'breakfast'));
    expect(path.landsAtG).toBe(path.stops.reduce((n, s) => n + s.proteinG, 0));
    expect(path.landsAtG).toBeGreaterThanOrEqual(100);
    // Every dish once, with its real protein.
    expect(new Set(path.stops.map((s) => s.recipeKey)).size).toBe(path.stops.length);
    for (const s of path.stops) expect(s.proteinG).toBe(recipe(s.recipeKey)?.proteinG);
  });

  it('skips a window that already has a meal, and never makes one up for the past', () => {
    // 1:20pm, lunch logged at 11:40am.
    const path = proteinPath({ appMinutes: 800, mealMinutes: [700], proteinG: 40, targetG: 112, prefs: anyone });
    expect(path.stops.map((s) => s.slot)).not.toContain('breakfast');
    expect(path.stops.map((s) => s.slot)).not.toContain('lunch');
    expect(path.stops.map((s) => s.slot)).toContain('dinner');
  });

  it('makes a small gap one stop, in the soonest open window', () => {
    const path = proteinPath({ appMinutes: 900, mealMinutes: [500, 700], proteinG: 95, targetG: 112, prefs: anyone });
    expect(path.stops).toHaveLength(1);
    expect(path.stops[0]).toMatchObject({ slot: 'snack', now: true });
  });

  it('still has a late snack when every window is used', () => {
    const path = proteinPath({ appMinutes: 1400, mealMinutes: [500, 700, 900, 1100, 1350], proteinG: 90, targetG: 112, prefs: anyone });
    expect(path.stops).toHaveLength(1);
    expect(path.stops[0].slot).toBe('late');
  });

  it('only picks dishes that fit how they eat, and a reroll changes the picks', () => {
    const input = { appMinutes: 480, mealMinutes: [], proteinG: 10, targetG: 120, prefs: vegan };
    const first = proteinPath(input);
    for (const s of first.stops) expect(suits(s.recipeKey, vegan)).toBe(true);
    const second = proteinPath({ ...input, reroll: 1 });
    expect(second.stops.map((s) => s.recipeKey)).not.toEqual(first.stops.map((s) => s.recipeKey));
  });
});

describe('fridge raid', () => {
  it('finds what was named, without counting black pepper as a vegetable', () => {
    expect(fridgeItemsIn('I have eggs, spinach and rice', 'any', [])).toEqual(['eggs', 'rice', 'veggies']);
    expect(fridgeItemsIn('just black pepper', 'any', [])).toEqual([]);
    expect(fridgeItemsIn('eggs and tofu', 'vegan', [])).toEqual(['tofu']);
    expect(fridgeItemsIn('eggs and tofu', 'any', ['eggs', 'soy'])).toEqual([]);
  });

  it('puts the dish that uses the most of it first, and leaves kitchen basics off the list', () => {
    expect(fridgeMatches([], anyone)).toEqual([]);
    const matches = fridgeMatches(['eggs', 'veggies', 'bread'], anyone);
    expect(matches.length).toBeGreaterThan(3);
    const picked = ['eggs', 'veggies', 'bread'];
    const score = (m: (typeof matches)[number]) => fridgeItemsUsed(m, picked).length * 1000 + m.have.length * 3 - m.need.length;
    for (let i = 1; i < matches.length; i++) expect(score(matches[i - 1])).toBeGreaterThanOrEqual(score(matches[i]));
    for (const m of matches) {
      expect(m.have.length).toBeGreaterThan(0);
      expect(m.need.some((line) => /^(salt|olive oil|black pepper)$/i.test(line.trim()))).toBe(false);
      const r = recipe(m.recipeKey);
      expect([...m.have, ...m.need].every((line) => r?.ingredients.includes(line))).toBe(true);
    }
  });

  it('ranks a dish using more of the picked things first', () => {
    const matches = fridgeMatches(['eggs', 'veggies'], anyone);
    expect(fridgeItemsUsed(matches[0], ['eggs', 'veggies'])).toEqual(['eggs', 'veggies']);
    const used = matches.map((m) => fridgeItemsUsed(m, ['eggs', 'veggies']).length);
    expect(used).toEqual([...used].sort((a, b) => b - a));
  });

  it('only matches dishes that fit how they eat', () => {
    const matches = fridgeMatches(['beans', 'rice', 'veggies'], vegan);
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) expect(suits(m.recipeKey, vegan)).toBe(true);
  });
});

describe('surprise me', () => {
  it('lands on the same dish for the same spin, never the one just shown, always one that fits', () => {
    const a = surpriseDish(vegan, 42);
    expect(surpriseDish(vegan, 42)?.key).toBe(a?.key);
    expect(a && suits(a.key, vegan)).toBe(true);
    for (let seed = 0; seed < 40; seed++) expect(surpriseDish(anyone, seed, a?.key ?? null)?.key).not.toBe(a?.key);
    // Seeds next to each other (each "Spin again") still land all over.
    const picks = new Set(Array.from({ length: 40 }, (_, seed) => surpriseDish(anyone, seed)?.key));
    expect(picks.size).toBeGreaterThan(15);
    const spins = new Set(Array.from({ length: 10 }, (_, i) => surpriseDish(anyone, 1_733_000_000 + i)?.key));
    expect(spins.size).toBeGreaterThan(5);
  });
});

describe('the protein quiz', () => {
  const avoids: Avoid[][] = [[], ['dairy'], ['soy', 'nuts'], ['fish', 'shellfish', 'eggs'], ['gluten', 'nuts', 'soy'], ['dairy', 'gluten', 'nuts', 'eggs', 'fish', 'shellfish', 'soy']];

  it('every food is real, unique and named', () => {
    expect(new Set(QUIZ_FOODS.map((f) => f.key)).size).toBe(QUIZ_FOODS.length);
    for (const f of QUIZ_FOODS) {
      expect(f.name.length).toBeGreaterThan(2);
      expect(f.proteinG).toBeGreaterThan(0);
    }
  });

  it.each(DIETS.flatMap((diet) => avoids.map((avoid) => [diet, avoid] as [Diet, Avoid[]])))('%s avoiding %j: five fair rounds that fit', (diet, avoid) => {
    for (let seed = 0; seed < 25; seed++) {
      const rounds = quizRounds(seed, diet, avoid);
      expect(rounds).toHaveLength(QUIZ_ROUNDS);
      const keys = rounds.flatMap((r) => [r.a, r.b]);
      expect(new Set(keys).size).toBe(keys.length);
      for (const r of rounds) {
        const a = quizFood(r.a);
        const b = quizFood(r.b);
        expect(a && b).toBeTruthy();
        if (!a || !b) continue;
        expect(Math.abs(a.proteinG - b.proteinG)).toBeGreaterThanOrEqual(QUIZ_MIN_GAP);
        for (const f of [a, b]) {
          expect(suitsDiet(f.diet, diet)).toBe(true);
          expect(f.contains.some((c) => avoid.includes(c))).toBe(false);
        }
        expect(quizAnswer(r)).toBe(a.proteinG > b.proteinG ? 0 : 1);
      }
    }
  });

  it('always has five rounds for most people, and a seed changes them', () => {
    for (let seed = 0; seed < 40; seed++) expect(quizRounds(seed, 'any', [])).toHaveLength(QUIZ_ROUNDS);
    expect(quizRounds(1, 'any', [])).not.toEqual(quizRounds(2, 'any', []));
  });

  it('names a tier for the score', () => {
    expect([5, 4, 3, 2, 0].map((s) => quizTier(s, 5))).toEqual(['perfect', 'pro', 'rising', 'rookie', 'rookie']);
  });
});

describe('rate my plate', () => {
  it('rates by protein alone', () => {
    expect([45, 30, 29, 20, 19, 0].map(plateTier)).toEqual(['power', 'power', 'solid', 'solid', 'boost', 'boost']);
  });

  it('offers easy adds that fit, smallest first, and none for a power plate', () => {
    expect(plateBoosts(PLATE_AIM_G, 'any', [])).toEqual([]);
    const adds = plateBoosts(10, 'any', []);
    expect(adds).toHaveLength(3);
    const grams = adds.map((k) => BOOSTS.find((b) => b.key === k)?.proteinG ?? 0);
    expect(grams).toEqual([...grams].sort((a, b) => a - b));
    expect(Math.max(...grams)).toBeGreaterThanOrEqual(PLATE_AIM_G - 10);
    // A spread of sizes, not three of the same.
    expect(grams.every((g, i) => i === 0 || g - grams[i - 1] > 2)).toBe(true);
    expect(adds).toEqual(['tempeh', 'tuna', 'greek-yogurt']);
    for (const k of plateBoosts(12, 'vegan', ['soy'])) {
      const b = BOOSTS.find((x) => x.key === k);
      expect(b && suitsDiet(b.diet, 'vegan')).toBe(true);
      expect(b?.contains).not.toContain('soy');
    }
    expect(plateBoosts(5, 'vegetarian', ['dairy', 'eggs']).every((k) => !['greek-yogurt', 'whey', 'cottage', 'string-cheese', 'eggs'].includes(k))).toBe(true);
  });

  it("every add's protein fits inside its calories", () => {
    for (const b of BOOSTS) expect(b.proteinG * 4).toBeLessThanOrEqual(b.calories);
  });
});

describe('what the coach noticed', () => {
  const today = '2026-12-07';
  // Two weeks: weekends start with a 30g scramble and get there; weekdays start with 4g toast and don't.
  // Chicken rice (40g) is dinner every day.
  const history: LoggedMeal[] = Array.from({ length: 14 }, (_, i) => addDays(today, -(i + 1))).flatMap((date) => {
    const weekend = isoWeekday(date) >= 6;
    return [
      { date, minutes: 480, name: weekend ? 'Egg scramble' : 'Toast', proteinG: weekend ? 30 : 4 },
      { date, minutes: 1100, name: 'Chicken rice', proteinG: 40 },
    ];
  });
  const weekends = history.filter((m) => isoWeekday(m.date) >= 6 && m.minutes === 480).map((m) => m.date);

  it('says it is still learning with under three days', () => {
    const meals = history.filter((m) => m.date >= addDays(today, -2));
    expect(coachInsights({ meals, workoutDates: [], targetG: 60, today })).toEqual([{ kind: 'early', days: 2 }]);
  });

  it('finds the MVP, the first meal effect, the best day, the timing, workout days and the last two weeks', () => {
    const meals = [...history, { date: today, minutes: 600, name: 'Chicken rice', proteinG: 200 }, { date: addDays(today, -40), minutes: 600, name: 'Old', proteinG: 99 }];
    const out = coachInsights({ meals, workoutDates: weekends, targetG: 60, today });
    const find = <K extends Insight['kind']>(k: K) => out.find((i) => i.kind === k) as Extract<Insight, { kind: K }> | undefined;
    // Today (still going) and anything older than four weeks are left out.
    expect(find('mvp')).toEqual({ kind: 'mvp', food: 'Chicken rice', grams: 560, times: 14 });
    expect(find('firstMeal')).toEqual({ kind: 'firstMeal', strongHit: 4, strongDays: 4, weakHit: 0, weakDays: 10 });
    expect(find('firstMealAvg')).toBeUndefined();
    expect(find('bestDay')?.avgG).toBe(70);
    expect([6, 7]).toContain(find('bestDay')?.weekday);
    // 560 of 720 grams came after 5pm.
    expect(find('timing')).toEqual({ kind: 'timing', latePct: 78 });
    expect(find('workout')).toEqual({ kind: 'workout', workoutAvgG: 70, restAvgG: 44 });
    expect(find('consistency')).toEqual({ kind: 'consistency', days: 14, hits: 4 });

    expect(coachPatterns(out)).toEqual({ mvp: 'Chicken rice', bestWeekday: find('bestDay')?.weekday, firstMealAvgG: null, latePct: 78, loggedDays14: 14 });
  });

  it('gives the first meal average when there is no clear effect', () => {
    const flat = history.map((m) => (m.minutes === 480 ? { ...m, name: 'Oats', proteinG: 10 } : m));
    const out = coachInsights({ meals: flat, workoutDates: [], targetG: 60, today });
    expect(out.find((i) => i.kind === 'firstMealAvg')).toEqual({ kind: 'firstMealAvg', avgG: 10 });
    expect(out.find((i) => i.kind === 'workout')).toBeUndefined();
  });

  it('turns each day', () => {
    expect(daySeed('2026-12-08') - daySeed('2026-12-07')).toBe(1);
  });
});
