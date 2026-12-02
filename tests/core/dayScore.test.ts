import { bestScoreBefore, scoreDay, tierFor } from '@core/dayScore.ts';
import type { MealRecord } from '@core/meals.ts';
import type { Quest } from '@core/quests.ts';

const DATE = '2026-12-02';
let n = 0;
const meal = (protein: number, kcal: number, over: Partial<MealRecord> = {}): MealRecord => ({
  id: `m${++n}`,
  foodName: `Meal ${n}`,
  portion: '1',
  servings: 1,
  caloriesPerServing: kcal,
  proteinGPerServing: protein,
  proteinGAtLog: protein,
  isEstimate: true,
  source: 'search',
  swapId: null,
  swapOption: null,
  countsAsSwap: false,
  loggedAt: '2026-12-02T18:00:00.000Z',
  timezone: 'UTC',
  ...over,
});
const quest = (done: boolean): Quest => ({ key: 'two_meals', current: done ? 2 : 0, need: 2, progress: done ? 1 : 0, done });
const base = { date: DATE, proteinTargetG: 120, floorKcal: 1200, workouts: [], quests: [] as Quest[] };

describe('the day score', () => {
  it('is 0 and a fresh start with nothing logged', () => {
    const day = scoreDay({ ...base, meals: [] });
    expect(day.score).toBe(0);
    expect(day.tier).toBe('fresh');
    expect(day.bestMeal).toBeNull();
    expect(day.boost).toEqual({ part: 'protein', points: 40 });
  });

  it('gives every point for a full day: protein, three meals, fueled, a workout and all quests', () => {
    const day = scoreDay({
      ...base,
      meals: [meal(40, 500), meal(45, 600), meal(40, 400, { foodName: 'Steak and eggs', countsAsSwap: true })],
      workouts: [{ date: DATE, minutes: 30 }],
      quests: [quest(true), quest(true), quest(true)],
    });
    expect(day.parts).toEqual({ protein: 40, logging: 20, fuel: 15, move: 15, quests: 10 });
    expect(day.score).toBe(100);
    expect(day.tier).toBe('legendary');
    expect(day.boost).toBeNull();
    expect(day.bestMeal).toEqual({ name: 'Meal 2', proteinG: 45 });
    expect(day.swaps).toBe(1);
  });

  it('never scores more for eating less: fuel points stop at the floor, and less food only loses points', () => {
    const enough = scoreDay({ ...base, meals: [meal(30, 700), meal(30, 700)] });
    const more = scoreDay({ ...base, meals: [meal(30, 1400), meal(30, 1400)] });
    const less = scoreDay({ ...base, meals: [meal(30, 300), meal(30, 300)] });
    expect(enough.parts.fuel).toBe(15);
    expect(more.score).toBe(enough.score);
    expect(less.parts.fuel).toBe(8);
    expect(less.score).toBeLessThan(enough.score);
  });

  it('scores part of each piece, and points the boost at the biggest gap', () => {
    const day = scoreDay({ ...base, meals: [meal(60, 1300)], workouts: [{ date: DATE, minutes: 14 }], quests: [quest(true), quest(false), quest(false)] });
    expect(day.parts).toEqual({ protein: 20, logging: 8, fuel: 15, move: 11, quests: 3 });
    expect(day.score).toBe(57);
    expect(day.tier).toBe('solid');
    expect(day.boost).toEqual({ part: 'protein', points: 20 });
  });

  it('names the tiers', () => {
    expect([0, 1, 39, 40, 59, 60, 74, 75, 89, 90, 100].map(tierFor)).toEqual([
      'fresh', 'warm', 'warm', 'solid', 'solid', 'strong', 'strong', 'fire', 'fire', 'legendary', 'legendary',
    ]);
  });

  it('finds the best earlier day with meals', () => {
    const scores = [
      { date: '2026-11-28', score: 81, mealCount: 3 },
      { date: '2026-11-30', score: 64, mealCount: 2 },
      { date: '2026-12-03', score: 99, mealCount: 3 }, // later: not "before"
    ];
    expect(bestScoreBefore(scores, DATE)).toBe(81);
    expect(bestScoreBefore([], DATE)).toBe(0);
  });
});
