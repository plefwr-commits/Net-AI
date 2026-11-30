import { emptyDay } from '@core/homeState.ts';
import { buildRecap, recapToShow, recapWeekFor } from '@core/recap.ts';
import type { DayTotals } from '@core/types.ts';

// Week of Mon 2026-11-23 .. Sun 2026-11-29. Mon 2026-11-30 starts the next one.
const at = (date: string, hour: number, minute = 0) => ({ date, minutes: hour * 60 + minute });

describe('weekly recap window', () => {
  it('opens Sunday at 6pm', () => {
    expect(recapWeekFor(at('2026-11-29', 17, 59))).toBeNull();
    expect(recapWeekFor(at('2026-11-29', 18, 0))).toBe('2026-11-23');
  });

  it("stays open all of Monday's app day and still covers the week that just ended", () => {
    expect(recapWeekFor(at('2026-11-30', 2, 0))).toBe('2026-11-23');
    expect(recapWeekFor(at('2026-11-30', 23, 59))).toBe('2026-11-23');
    // 1:59am Tuesday is still Monday's app day.
    expect(recapWeekFor(at('2026-11-30', 25, 59))).toBe('2026-11-23');
  });

  it('closes on Tuesday: a week that was not opened in time is skipped', () => {
    expect(recapWeekFor(at('2026-12-01', 9))).toBeNull();
    expect(recapWeekFor(at('2026-11-26', 9))).toBeNull();
  });

  it('shows once per week', () => {
    expect(recapToShow(at('2026-11-30', 9), new Set(['2026-11-23']))).toBeNull();
    expect(recapToShow(at('2026-11-30', 9), new Set(['2026-11-16']))).toBe('2026-11-23');
  });
});

describe('weekly recap content', () => {
  const days: DayTotals[] = [
    { ...emptyDay('2026-11-22'), mealCount: 4, proteinG: 150, swapsMade: 1 }, // previous week
    { ...emptyDay('2026-11-23'), mealCount: 3, proteinG: 130, swapsMade: 1 },
    { ...emptyDay('2026-11-25'), mealCount: 2, proteinG: 60 },
    { ...emptyDay('2026-11-29'), mealCount: 4, proteinG: 121, swapsMade: 2 },
    { ...emptyDay('2026-11-30'), mealCount: 2, proteinG: 140, swapsMade: 1 }, // the new week
  ];

  it('covers Monday to Sunday of the week that just ended, even viewed on Monday', () => {
    const week = recapWeekFor(at('2026-11-30', 10))!;
    expect(buildRecap({ weekStart: week, days, proteinTargetG: 120, currentStreak: 3 })).toEqual({
      weekStart: '2026-11-23',
      weekEnd: '2026-11-29',
      proteinDaysHit: 2,
      mealsLogged: 9,
      swapsMade: 3,
      currentStreak: 3,
    });
  });

  it('never includes calories, weight or days under max', () => {
    const recap = buildRecap({ weekStart: '2026-11-23', days, proteinTargetG: 120, currentStreak: 3 });
    expect(Object.keys(recap).sort()).toEqual(['currentStreak', 'mealsLogged', 'proteinDaysHit', 'swapsMade', 'weekEnd', 'weekStart']);
  });
});
