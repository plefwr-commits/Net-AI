import {
  averageSleep,
  chargeFor,
  chargeTier,
  fullDaySteps,
  goodSleepStreak,
  missionFor,
  missionProgress,
  recommendDay,
  sleepNeed,
  sleepVerdict,
  workoutDaysInARow,
} from '@core/dayCheckin.ts';

const TODAY = '2026-12-03';

describe('sleep', () => {
  it('has a sweet spot by age', () => {
    expect(sleepNeed(16)).toEqual({ min: 8, max: 10, ideal: 9 });
    expect(sleepNeed(30)).toEqual({ min: 7, max: 9, ideal: 8 });
    expect(sleepNeed(70)).toEqual({ min: 7, max: 8, ideal: 7.5 });
  });

  it('reacts to the hours', () => {
    const need = sleepNeed(30);
    expect([5, 6.5, 7, 9, 10, 10.5].map((h) => sleepVerdict(h, need))).toEqual(['short', 'little', 'sweet', 'sweet', 'sweet', 'long']);
  });

  it('turns hours and how it felt into a charge', () => {
    const need = sleepNeed(30);
    expect(chargeFor(8, 5, need)).toBe(100);
    expect(chargeFor(10, 5, need)).toBe(100); // a long night doesn't add more
    expect(chargeFor(7, 3, need)).toBe(85);
    expect(chargeFor(5, 2, need)).toBe(58);
    expect(chargeFor(3, 1, need)).toBe(30);
    expect([100, 85, 84, 65, 64, 40, 39].map(chargeTier)).toEqual(['full', 'full', 'high', 'high', 'half', 'half', 'low']);
  });

  it('counts good nights in a row and the week average', () => {
    const need = sleepNeed(30);
    const entries = [
      { date: '2026-12-03', hours: 8, quality: 4 as const },
      { date: '2026-12-02', hours: 7.5, quality: 4 as const },
      { date: '2026-12-01', hours: 6, quality: 2 as const },
      { date: '2026-11-30', hours: 8, quality: 5 as const },
    ];
    expect(goodSleepStreak(entries, TODAY, need)).toBe(2);
    expect(averageSleep(entries, TODAY)).toBe(7.4);
    expect(averageSleep(entries.slice(0, 2), TODAY)).toBeNull();
  });
});

describe('the day', () => {
  it('recommends a full day usually, lighter when tired or after three workout days', () => {
    expect(recommendDay({ charge: 90, workoutDaysInARow: 0 })).toBe('full');
    expect(recommendDay({ charge: 90, workoutDaysInARow: 3 })).toBe('light');
    expect(recommendDay({ charge: 50, workoutDaysInARow: 0 })).toBe('light');
    expect(recommendDay({ charge: 30, workoutDaysInARow: 0 })).toBe('rest');
    expect(workoutDaysInARow(['2026-12-02', '2026-12-01', '2026-11-30', '2026-11-28'], TODAY)).toBe(3);
    expect(workoutDaysInARow(['2026-12-03', '2026-12-02'], TODAY)).toBe(2);
    expect(workoutDaysInARow(['2026-12-01'], TODAY)).toBe(0);
  });

  it('sets a mission: more steps and moving on a full day, the same protein every day, and a bedtime for the ideal sleep', () => {
    const base = { age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 7 * 60, sleepIdeal: 8 };
    const full = missionFor({ ...base, dayType: 'full' });
    const light = missionFor({ ...base, dayType: 'light' });
    const rest = missionFor({ ...base, dayType: 'rest' });
    expect(full).toEqual({ dayType: 'full', steps: 10000, moveMinutes: 30, moveKind: 'any', proteinG: 112, bedtimeMinutes: 23 * 60 });
    expect(light).toMatchObject({ steps: 7000, moveMinutes: 15, moveKind: 'easy', proteinG: 112 });
    expect(rest).toMatchObject({ steps: 4500, moveMinutes: 10, moveKind: 'stretch', proteinG: 112 });
    expect(missionFor({ ...base, dayType: 'full', wakeMinutes: 6 * 60 + 40, sleepIdeal: 7.5 }).bedtimeMinutes).toBe(23 * 60 + 15);
  });

  it('is gentler with age and when pregnant or breastfeeding', () => {
    expect(fullDaySteps(70, false)).toBe(7500);
    expect(fullDaySteps(55, false)).toBe(9000);
    expect(fullDaySteps(30, true)).toBe(8000);
    expect(missionFor({ dayType: 'full', age: 30, gentle: true, proteinTargetG: 100, wakeMinutes: 420, sleepIdeal: 8 })).toMatchObject({ moveMinutes: 20, moveKind: 'easy' });
  });

  it('tracks the mission from steps tapped, minutes moved and protein logged', () => {
    const mission = missionFor({ dayType: 'full', age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 420, sleepIdeal: 8 });
    expect(missionProgress({ mission, stepsDone: false, moveMinutesToday: 15, proteinToday: 120 })).toEqual([
      { key: 'steps', done: false, progress: 0 },
      { key: 'move', done: false, progress: 0.5 },
      { key: 'protein', done: true, progress: 1 },
    ]);
  });
});
