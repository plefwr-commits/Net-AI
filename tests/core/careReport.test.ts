import {
  availableParts,
  buildCareReport,
  cleanReportPrefs,
  defaultParts,
  EMPTY_REPORT_PREFS,
  isVisitPageReminderId,
  isVisitReminderId,
  NAME_MAX_CHARS,
  NOTE_MAX_CHARS,
  orderedParts,
  PART_ORDER,
  partHasData,
  REPORT_AUDIENCES,
  REPORT_PARTS,
  type ReportInput,
  reportSpan,
  upcomingVisit,
  visitReminderId,
} from '@core/careReport.ts';
import type { MealRecord } from '@core/meals.ts';
import { REMINDER_ID_PREFIX } from '@core/reminders.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

const TZ = 'UTC';

let n = 0;
function meal(date: string, time: string, extra: Partial<MealRecord> = {}): MealRecord {
  n += 1;
  return {
    id: `m${n}`,
    foodName: 'Chicken bowl',
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: 40,
    proteinGAtLog: 40,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: `${date}T${time}:00.000Z`,
    timezone: TZ,
    plants: [],
    fiberGPerServing: 5,
    ...extra,
  } as MealRecord;
}

function workout(date: string, minutes: number, activity: WorkoutRecord['activity'] = 'walk'): WorkoutRecord {
  n += 1;
  return { id: `w${n}`, date, activity, intensity: 'moderate', minutes, burnLow: 100, burnHigh: 140, burnLogged: 120, loggedAt: `${date}T18:00:00.000Z` };
}

function input(extra: Partial<ReportInput> = {}): ReportInput {
  return {
    from: '2026-11-30',
    to: '2026-12-13',
    timeZone: TZ,
    meals: [],
    workouts: [],
    sleep: [],
    feel: [],
    fullness: [],
    glp1: null,
    patterns: [],
    proteinTargetG: 100,
    fiberTargetG: 25,
    ...extra,
  };
}

describe('the span', () => {
  it('is the last full days, ending yesterday', () => {
    expect(reportSpan('2026-12-10', 14)).toEqual({ from: '2026-11-26', to: '2026-12-09' });
    expect(reportSpan('2026-12-10', 28)).toEqual({ from: '2026-11-12', to: '2026-12-09' });
  });
});

describe('buildCareReport', () => {
  it('has a row for every day, and averages only the days with food logged', () => {
    const report = buildCareReport(
      input({
        meals: [
          meal('2026-11-30', '08:30', { proteinGPerServing: 30 }),
          meal('2026-11-30', '13:00', { proteinGPerServing: 50 }),
          meal('2026-12-01', '09:10', { proteinGPerServing: 60, servings: 2 }),
          // Outside the report: never counted.
          meal('2026-12-20', '09:00', { proteinGPerServing: 300 }),
        ],
      }),
    );
    expect(report.dayCount).toBe(14);
    expect(report.days).toHaveLength(14);
    expect(report.loggedDays).toBe(2);
    expect(report.days[0]).toMatchObject({ date: '2026-11-30', meals: 2, proteinG: 80, calories: 1000, firstMeal: 8 * 60 + 30, lastMeal: 13 * 60 });
    expect(report.days[1]).toMatchObject({ meals: 1, proteinG: 120 });
    // (80 + 120) / 2, not over all 14 days.
    expect(report.protein).toEqual({ avgG: 100, targetG: 100, hitDays: 1, bestG: 120 });
    expect(report.calories.avg).toBe(1000);
    expect(report.rhythm.mealsPerDay).toBe(1.5);
    expect(report.rhythm.firstMealProteinG).toBe(75);
  });

  it('uses the app day: a 1am snack belongs to the day before', () => {
    const report = buildCareReport(input({ meals: [meal('2026-12-02', '01:00')] }));
    expect(report.days.find((d) => d.date === '2026-12-01')?.meals).toBe(1);
    expect(report.days.find((d) => d.date === '2026-12-01')?.firstMeal).toBe(60);
  });

  it('gives the middle first and last meal times, to 5 minutes', () => {
    const report = buildCareReport(
      input({
        meals: [meal('2026-11-30', '07:02'), meal('2026-11-30', '19:00'), meal('2026-12-01', '08:01'), meal('2026-12-01', '20:00'), meal('2026-12-02', '09:00'), meal('2026-12-02', '21:00')],
      }),
    );
    expect(report.rhythm.firstMeal).toBe(8 * 60);
    expect(report.rhythm.lastMeal).toBe(20 * 60);
  });

  it('counts plants across the report, by week, by group and most often', () => {
    const report = buildCareReport(
      input({
        meals: [
          meal('2026-11-30', '12:00', { plants: ['spinach', 'tomato'] }),
          meal('2026-12-01', '12:00', { plants: ['spinach', 'lentils'] }),
          meal('2026-12-08', '12:00', { plants: ['spinach'] }),
        ],
      }),
    );
    expect(report.plants.distinct).toBe(3);
    expect(report.plants.weeks).toEqual([
      { from: '2026-11-30', count: 3 },
      { from: '2026-12-07', count: 1 },
    ]);
    expect(report.plants.top[0]).toEqual({ name: expect.any(String), days: 3 });
    expect(report.plants.groups.reduce((s, g) => s + g.count, 0)).toBe(3);
    expect(report.days[0].plants).toBe(2);
  });

  it('reads sleep, feel checks and moves', () => {
    const report = buildCareReport(
      input({
        sleep: [
          { date: '2026-11-30', hours: 7, quality: 4 },
          { date: '2026-12-01', hours: 8, quality: 3 },
          { date: '2026-10-01', hours: 2, quality: 1 },
        ],
        feel: [
          { date: '2026-11-30', slot: 'morning', energy: 4, mood: 3, gut: 5, at: '2026-11-30T09:00:00.000Z' },
          { date: '2026-11-30', slot: 'evening', energy: 2, mood: 3, gut: 5, at: '2026-11-30T20:00:00.000Z' },
          { date: '2026-12-02', slot: 'morning', energy: 5, mood: 4, gut: 3, at: '2026-12-02T09:00:00.000Z' },
        ],
        workouts: [workout('2026-11-30', 30), workout('2026-11-30', 20, 'strength'), workout('2026-12-03', 45)],
      }),
    );
    expect(report.sleep).toEqual({ nights: 2, avgHours: 7.5, avgQuality: 3.5 });
    expect(report.days[0]).toMatchObject({ energy: 3, mood: 3, gut: 5, moveMinutes: 50, sleepHours: 7 });
    expect(report.feel.days).toBe(2);
    expect(report.feel.avg).toEqual({ energy: 4, mood: 3.5, gut: 4 });
    expect(report.moves.days).toBe(2);
    expect(report.moves.minutes).toBe(95);
    expect(report.moves.activities[0]).toEqual({ activity: 'walk', times: 2, minutes: 75 });
  });

  it('counts hunger and fullness, and how many meals ended comfortable', () => {
    const report = buildCareReport(
      input({
        fullness: [
          { mealId: 'a', date: '2026-11-30', before: 2, after: 3 },
          { mealId: 'b', date: '2026-12-01', before: 2, after: 4 },
          { mealId: 'c', date: '2026-12-02', before: null, after: 5 },
          { mealId: 'd', date: '2026-12-03', before: 1, after: null },
          { mealId: 'e', date: '2026-01-01', before: 1, after: 1 },
        ],
      }),
    );
    expect(report.fullness.before).toEqual([1, 2, 0, 0, 0]);
    expect(report.fullness.after).toEqual([0, 0, 1, 1, 1]);
    expect(report.fullness.rated).toBe(3);
    expect(report.fullness.comfy).toBe(2);
  });

  it('lists the most logged foods, the same food under any case or spacing', () => {
    const report = buildCareReport(
      input({
        meals: [
          meal('2026-11-30', '08:00', { foodName: 'Greek yogurt', proteinGPerServing: 20, caloriesPerServing: 150 }),
          meal('2026-12-01', '08:00', { foodName: 'greek  yogurt ', proteinGPerServing: 24, caloriesPerServing: 170 }),
          meal('2026-12-01', '12:00', { foodName: 'Chicken bowl' }),
        ],
      }),
    );
    expect(report.foods[0]).toEqual({ name: 'greek  yogurt', times: 2, proteinG: 22, calories: 160 });
    expect(report.foods[1]).toMatchObject({ name: 'Chicken bowl', times: 1 });
  });

  it('adds the GLP-1 tummy checks only when GLP-1 is on', () => {
    const off = buildCareReport(input());
    expect(off.glp1).toBeNull();
    expect(off.days[0].tummy).toBeNull();
    const on = buildCareReport(
      input({
        glp1: {
          form: 'weekly',
          shotDay: 4,
          tummy: [
            { date: '2026-11-30', kinds: ['nausea', 'full_fast'] },
            { date: '2026-12-01', kinds: [] },
            { date: '2026-12-02', kinds: ['nausea'] },
          ],
        },
      }),
    );
    expect(on.glp1).toEqual({
      form: 'weekly',
      shotDay: 4,
      checks: 3,
      goodDays: 1,
      kinds: [
        { kind: 'nausea', days: 2 },
        { kind: 'full_fast', days: 1 },
      ],
    });
    expect(on.days[0].tummy).toEqual(['nausea', 'full_fast']);
    expect(on.days[1].tummy).toEqual([]);
    expect(on.days[3].tummy).toBeNull();
  });

  it('is empty but whole with nothing logged', () => {
    const report = buildCareReport(input());
    expect(report.loggedDays).toBe(0);
    expect(report.protein.avgG).toBeNull();
    expect(report.rhythm.mealsPerDay).toBeNull();
    for (const part of REPORT_PARTS) if (part !== 'glp1') expect(partHasData(report, part)).toBe(false);
  });
});

describe('parts', () => {
  const ctx = { numbersOff: false, glp1On: false, hasFullness: false };

  it('hides calories with numbers off, GLP-1 when off and fullness without ratings', () => {
    expect(availableParts(ctx)).not.toEqual(expect.arrayContaining(['glp1']));
    expect(availableParts(ctx)).not.toContain('fullness');
    expect(availableParts({ ...ctx, numbersOff: true })).not.toContain('calories');
    expect(availableParts({ numbersOff: false, glp1On: true, hasFullness: true })).toEqual(expect.arrayContaining(['glp1', 'fullness', 'calories']));
  });

  it('starts without calories, and without grams when numbers are off', () => {
    expect(defaultParts(ctx)).not.toContain('calories');
    expect(defaultParts(ctx)).toContain('grams');
    expect(defaultParts({ ...ctx, numbersOff: true })).not.toContain('grams');
  });

  it('orders by who it is for, with the day-by-day table last', () => {
    const all = availableParts({ numbersOff: false, glp1On: true, hasFullness: true });
    for (const audience of REPORT_AUDIENCES) {
      const ordered = orderedParts(all, audience, { numbersOff: false, glp1On: true, hasFullness: true });
      expect(ordered[ordered.length - 1]).toBe('days');
      expect(new Set(PART_ORDER[audience])).toEqual(new Set(REPORT_PARTS));
    }
    expect(orderedParts(all, 'doctor', { numbersOff: false, glp1On: true, hasFullness: true })[0]).toBe('glp1');
    expect(orderedParts(all, 'dietitian', { numbersOff: false, glp1On: true, hasFullness: true })[0]).toBe('grams');
    expect(orderedParts(['calories', 'sleep'], 'trainer', { ...ctx, numbersOff: true })).toEqual(['sleep']);
  });
});

describe('prefs', () => {
  it('reads back what was saved and drops anything odd', () => {
    expect(cleanReportPrefs(null)).toEqual(EMPTY_REPORT_PREFS);
    expect(
      cleanReportPrefs({
        audience: 'doctor',
        range: 14,
        parts: ['sleep', 'nope', 'grams'],
        notes: 'x'.repeat(NOTE_MAX_CHARS + 50),
        name: 'y'.repeat(NAME_MAX_CHARS + 5),
        visit: '2026-12-20',
        visitPage: true,
        lastMadeAt: '2026-12-10T10:00:00.000Z',
        made: 3,
      }),
    ).toEqual({
      audience: 'doctor',
      range: 14,
      parts: ['grams', 'sleep'],
      notes: 'x'.repeat(NOTE_MAX_CHARS),
      name: 'y'.repeat(NAME_MAX_CHARS),
      visit: '2026-12-20',
      visitPage: true,
      lastMadeAt: '2026-12-10T10:00:00.000Z',
      made: 3,
    });
    expect(cleanReportPrefs({ audience: 'boss', range: 7, visit: 'soon', made: -1, lastMadeAt: 'never' })).toEqual(EMPTY_REPORT_PREFS);
  });

  it('reminds only about a visit today or later', () => {
    expect(upcomingVisit({ visit: '2026-12-12' }, '2026-12-10')).toBe('2026-12-12');
    expect(upcomingVisit({ visit: '2026-12-10' }, '2026-12-10')).toBe('2026-12-10');
    expect(upcomingVisit({ visit: '2026-12-09' }, '2026-12-10')).toBeNull();
    expect(upcomingVisit({ visit: null }, '2026-12-10')).toBeNull();
  });

  it('gives the visit reminder its own id', () => {
    const id = visitReminderId('2026-12-11');
    expect(id.startsWith(REMINDER_ID_PREFIX)).toBe(true);
    expect(isVisitReminderId(id)).toBe(true);
    expect(isVisitReminderId(`${REMINDER_ID_PREFIX}2026-12-11`)).toBe(false);
    expect(isVisitPageReminderId(id)).toBe(false);
    // The page for her doctor has its own, which is still a visit's.
    const hers = visitReminderId('2026-12-11', true);
    expect(hers).not.toBe(id);
    expect(isVisitReminderId(hers)).toBe(true);
    expect(isVisitPageReminderId(hers)).toBe(true);
  });
});
