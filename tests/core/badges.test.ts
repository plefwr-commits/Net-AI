import { badgesFor, badgeStats } from '@core/badges.ts';
import { emptyDay } from '@core/homeState.ts';
import type { DayTotals } from '@core/types.ts';

const day = (i: number, over: Partial<DayTotals> = {}): DayTotals => ({
  ...emptyDay(new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10)),
  mealCount: 3,
  calories: 1800,
  proteinG: 90,
  rewardProteinG: 90,
  firstLogMinutes: 10 * 60,
  ...over,
});

describe('badges', () => {
  it('counts what is worth repeating from all-time days', () => {
    const days = [day(0, { proteinG: 120, firstLogMinutes: 8 * 60 }), day(1, { proteinG: 160 }), day(2, { mealCount: 0, proteinG: 0 })];
    expect(badgeStats({ days, proteinTargetG: 112, swapCount: 4, bestStreak: 2 })).toEqual({
      daysLogged: 2,
      meals: 6,
      proteinDays: 2,
      bestProteinDay: 160,
      swaps: 4,
      bestStreak: 2,
      earlyDays: 1,
      powerUps: 0,
      comebacks: 0,
    });
  });

  it('earns tiers in order, with progress toward the next', () => {
    const stats = { daysLogged: 30, meals: 60, proteinDays: 0, bestProteinDay: 210, swaps: 1, bestStreak: 6, earlyDays: 0, powerUps: 26, comebacks: 3 };
    const byKey = Object.fromEntries(badgesFor(stats).map((b) => [b.key, b]));
    expect(byKey.logger).toMatchObject({ tier: 2, next: 100, progress: 0 });
    expect(byKey.meals).toMatchObject({ tier: 1, next: 100 });
    expect(byKey.meals.progress).toBeCloseTo(35 / 75);
    expect(byKey.peak).toMatchObject({ tier: 3, next: null, progress: 1 });
    expect(byKey.swapper).toMatchObject({ tier: 1, next: 10 });
    expect(byKey.streak).toMatchObject({ tier: 0, next: 7 });
    expect(byKey.mover).toMatchObject({ tier: 2, next: 100 });
    expect(byKey.comeback).toMatchObject({ tier: 2, next: 6 });
  });

  it('counts finished comeback runs for Bounce back', () => {
    // Logged 0-1, away 2-5, back 6, 7, 9 (a finished run), away 10-13, back 14 only.
    const days = [0, 1, 6, 7, 9, 14].map((i) => day(i));
    expect(badgeStats({ days, proteinTargetG: 112, swapCount: 0, bestStreak: 2 }).comebacks).toBe(1);
  });

  it('never takes back a tier already shown', () => {
    const stats = { daysLogged: 0, meals: 0, proteinDays: 3, bestProteinDay: 0, swaps: 0, bestStreak: 0, earlyDays: 0, powerUps: 0, comebacks: 0 };
    expect(badgesFor(stats, { protein: 1 }).find((b) => b.key === 'protein')).toMatchObject({ tier: 1, next: 25 });
  });

  it('never counts calories', () => {
    const light = badgeStats({ days: [day(0, { calories: 900 })], proteinTargetG: 112, swapCount: 0, bestStreak: 1 });
    const full = badgeStats({ days: [day(0, { calories: 3000 })], proteinTargetG: 112, swapCount: 0, bestStreak: 1 });
    expect(light).toEqual(full);
  });
});
