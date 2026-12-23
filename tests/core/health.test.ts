import { ACTIVE_MINUTES_WEEK, computeHealth, type HealthInput, healthOrder, healthScore } from '@core/health.ts';
import type { MealRecord } from '@core/meals.ts';
import type { BodyProfile, DayTotals } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

const TODAY = '2026-12-02'; // a Wednesday
const TZ = 'America/Chicago';
const body: BodyProfile = { goal: 'lose', sex: 'female', birthDate: '1996-06-15', heightCm: 165, weightKg: 70, pregnantOrBreastfeeding: false };

const day = (date: string, proteinG: number, mealCount = 3): DayTotals => ({ date, mealCount, calories: 1500, proteinG, rewardProteinG: proteinG, swapsMade: 0, firstLogMinutes: 480 });
let n = 0;
/** A meal at a local Chicago time (hour) on a date. */
const meal = (date: string, hour: number, protein: number): MealRecord => {
  const utc = new Date(`${date}T00:00:00.000Z`);
  utc.setUTCHours(hour + 6); // Chicago is UTC-6 in December
  return {
    id: `m${(n += 1)}`,
    foodName: 'Meal',
    portion: '1',
    servings: 1,
    caloriesPerServing: 400,
    proteinGPerServing: protein,
    proteinGAtLog: protein,
    isEstimate: false,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: utc.toISOString(),
    timezone: TZ,
  };
};
const workout = (date: string, minutes: number, intensity: WorkoutRecord['intensity'] = 'moderate'): WorkoutRecord => ({
  id: `w${(n += 1)}`,
  date,
  activity: 'run',
  intensity,
  minutes,
  burnLow: 1,
  burnHigh: 3,
  burnLogged: 2,
  loggedAt: `${date}T15:00:00.000Z`,
});
const input = (over: Partial<HealthInput> = {}): HealthInput => ({ profile: body, today: TODAY, days: [], meals: [], workouts: [], timeZone: TZ, ...over });

describe('Health hub measurements', () => {
  it('works out the energy the body uses at rest and on a normal day, from the same formula as the plan', () => {
    // Mifflin-St Jeor: 10*70 + 6.25*165 - 5*30 - 161 = 1420.25; Some walking x1.4 = 1988.
    expect(computeHealth(input()).energy).toEqual({ restKcal: 1420, dayKcal: 1990, status: 'info' });
  });

  it('compares protein per kg on logged days this week with the plan (1.6 for Lose)', () => {
    const h = computeHealth(input({ days: [day('2026-11-30', 112), day('2026-12-01', 98), day('2026-11-20', 300)] }));
    expect(h.protein).toMatchObject({ targetPerKg: 1.6, averagePerKg: 1.5, daysCounted: 2, status: 'great', older: false });
    expect(computeHealth(input()).protein.status).toBe('none');
    expect(computeHealth(input({ days: [day(TODAY, 40)] })).protein.status).toBe('building');
    expect(computeHealth(input({ profile: { ...body, birthDate: '1955-01-01' } })).protein.older).toBe(true);
  });

  it('counts active minutes in the last 7 days against 150, with hard minutes counting double', () => {
    // The 25th is a week ago; the 26th (before Monday) still counts.
    const h = computeHealth(input({ workouts: [workout('2026-11-26', 30), workout('2026-12-01', 20, 'hard'), workout('2026-11-25', 90)] }));
    expect(ACTIVE_MINUTES_WEEK).toBe(150);
    expect(h.active).toMatchObject({ minutes: 70, hardMinutes: 20, status: 'building' });
    expect(h.active.progress).toBeCloseTo(70 / 150);
    expect(computeHealth(input({ workouts: [workout(TODAY, 80, 'hard')] })).active.status).toBe('great');
  });

  it('counts meals with 25g+ protein over the last two weeks', () => {
    const meals = [meal('2026-12-01', 8, 30), meal('2026-12-01', 13, 20), meal('2026-12-02', 8, 40), meal('2026-11-01', 8, 50)];
    expect(computeHealth(input({ meals })).perMeal).toEqual({ hits: 2, meals: 3, averageG: 30, status: 'great' });
  });

  it('finds the usual eating window from days with two or more meals', () => {
    const meals = ['2026-11-28', '2026-11-29', '2026-11-30'].flatMap((d) => [meal(d, 8, 20), meal(d, 19, 30)]);
    expect(computeHealth(input({ meals })).rhythm).toEqual({ firstMinutes: 480, lastMinutes: 1140, windowHours: 11, days: 3 });
    expect(computeHealth(input({ meals: meals.slice(0, 4) })).rhythm).toBeNull();
  });

  it('gives the healthy weight range for the height, neutrally, and never while pregnant or breastfeeding', () => {
    expect(computeHealth(input()).weight).toEqual({ bmi: 25.7, minKg: 50.4, maxKg: 67.8, inside: false, status: 'info' });
    expect(computeHealth(input({ profile: { ...body, goal: 'maintain', pregnantOrBreastfeeding: true } })).weight).toBeNull();
  });

  it('suggests water from weight, plus today’s workouts', () => {
    expect(computeHealth(input()).water).toEqual({ ml: 2450, workoutMl: 0, status: 'info' });
    expect(computeHealth(input({ workouts: [workout(TODAY, 60)] })).water).toEqual({ ml: 2950, workoutMl: 500, status: 'info' });
  });

  it('puts first what matters most, and leaves out the weight card when it is hidden', () => {
    const h = computeHealth(input());
    expect(healthOrder(h, 'strength')[0]).toBe('protein');
    expect(healthOrder(h, 'energy')[0]).toBe('rhythm');
    expect(healthOrder(h, 'health')[0]).toBe('active');
    expect(healthOrder(h, null)).toHaveLength(7);
    const pregnant = computeHealth(input({ profile: { ...body, goal: 'maintain', pregnantOrBreastfeeding: true } }));
    expect(healthOrder(pregnant, 'health')).not.toContain('weight');
  });
});

describe('the health score', () => {
  it('is four habits from the last week, each worth a quarter', () => {
    const days = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', TODAY].map((d) => day(d, 112));
    const meals = ['2026-11-30', '2026-12-01', TODAY].flatMap((d) => [meal(d, 8, 30), meal(d, 19, 30)]);
    const workouts = [workout('2026-11-28', 60), workout('2026-12-01', 45, 'hard')];
    const s = healthScore({ ...input({ days, meals, workouts }), focus: null });
    expect(s.parts).toEqual({ showingUp: 1, protein: 1, moving: 1, spread: 1 });
    expect(s).toMatchObject({ score: 100, label: 'thriving' });
    expect(healthScore({ ...input(), focus: null })).toMatchObject({ score: 0, label: 'building' });
  });

  it('agrees with the active minutes on the list, whatever day the week started', () => {
    const workouts = [workout('2026-11-27', 60), workout('2026-12-01', 15, 'hard')];
    expect(healthScore({ ...input({ workouts }), focus: null }).parts.moving).toBe(computeHealth(input({ workouts })).active.progress);
    expect(computeHealth(input({ workouts })).active.minutes).toBe(90);
  });

  it('never rewards eating less: fewer calories with the same protein scores the same', () => {
    const lots = [day(TODAY, 112)];
    const less = [{ ...day(TODAY, 112), calories: 900 }];
    expect(healthScore({ ...input({ days: lots }), focus: null }).score).toBe(healthScore({ ...input({ days: less }), focus: null }).score);
  });

  it('names the quickest win, and ties go to what matters most to them', () => {
    // Nothing yet: every habit is 0, so the focus decides.
    expect(healthScore({ ...input(), focus: 'strength' }).quickestWin).toBe('protein');
    expect(healthScore({ ...input(), focus: 'health' }).quickestWin).toBe('moving');
    expect(healthScore({ ...input(), focus: null }).quickestWin).toBe('showingUp');
    // Logging every day with plenty of protein, but no Power Ups: moving is the win.
    const days = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', TODAY].map((d) => day(d, 112));
    const meals = ['2026-11-30', '2026-12-01', TODAY].flatMap((d) => [meal(d, 8, 30), meal(d, 19, 30)]);
    expect(healthScore({ ...input({ days, meals }), focus: 'strength' }).quickestWin).toBe('moving');
  });
});
