import { emptyDay } from '@core/homeState.ts';
import { dayXp, levelFor, totalXp, xpToReach } from '@core/levels.ts';

describe('XP', () => {
  it('counts showing up, meals (up to 6), protein (up to 200g) and swaps', () => {
    expect(dayXp({ mealCount: 0, proteinG: 0, swapsMade: 0 })).toBe(0);
    expect(dayXp({ mealCount: 3, proteinG: 112, swapsMade: 1 })).toBe(20 + 30 + 22 + 25);
    expect(dayXp({ mealCount: 12, proteinG: 500, swapsMade: 0 })).toBe(20 + 60 + 40);
  });

  it('never depends on calories or targets: eating less is never worth more', () => {
    const light = { ...emptyDay('2026-12-01'), mealCount: 3, calories: 900, proteinG: 60, swapsMade: 0 };
    const full = { ...light, calories: 2600 };
    expect(dayXp(light)).toBe(dayXp(full));
  });

  it('adds up every day', () => {
    expect(totalXp([{ mealCount: 1, proteinG: 30, swapsMade: 0 }, { mealCount: 2, proteinG: 50, swapsMade: 2 }])).toBe(36 + 100);
  });
});

describe('levels', () => {
  it('asks for 100 XP, then 50 more each level', () => {
    expect([1, 2, 3, 4, 5].map(xpToReach)).toEqual([0, 100, 250, 450, 700]);
  });

  it('places XP in its level with the progress toward the next', () => {
    expect(levelFor(0)).toEqual({ level: 1, xp: 0, intoLevel: 0, forNext: 100, progress: 0 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toMatchObject({ level: 2, intoLevel: 0, forNext: 150 });
    expect(levelFor(325)).toMatchObject({ level: 3, intoLevel: 75, forNext: 200, progress: 0.375 });
  });
});
