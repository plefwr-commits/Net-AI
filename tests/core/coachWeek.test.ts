// Stage 39: Sunday notes, and the experiments the coach keeps score on.

import type { LoggedMeal } from '@core/coachMoves.ts';
import { experimentProgress, notesWeek, pickExperiment, sundayNotes, type WeekData, weekNotes, weekStats } from '@core/coachWeek.ts';

// Monday 2026-11-30 to Sunday 2026-12-06.
const MON = '2026-11-30';
const meal = (date: string, minutes: number, proteinG: number, name = 'Eggs'): LoggedMeal => ({ date, minutes, name, proteinG });
const data = (meals: LoggedMeal[], extra: Partial<WeekData> = {}): WeekData => ({ meals, workoutDates: [], cookDates: [], targetG: 100, ...extra });

describe('which week the notes are about', () => {
  it('this week from Sunday 5pm, last week on Monday and Tuesday, the week so far otherwise', () => {
    expect(notesWeek('2026-12-06', 17 * 60)).toEqual({ weekStart: MON, through: '2026-12-06', soFar: false, due: true, nextWeek: '2026-12-07' });
    expect(notesWeek('2026-12-06', 16 * 60).due).toBe(false);
    expect(notesWeek('2026-12-07', 600)).toEqual({ weekStart: MON, through: '2026-12-06', soFar: false, due: true, nextWeek: '2026-12-07' });
    expect(notesWeek('2026-12-08', 600).weekStart).toBe(MON);
    expect(notesWeek('2026-12-09', 600)).toEqual({ weekStart: '2026-12-07', through: '2026-12-09', soFar: true, due: false, nextWeek: '2026-12-07' });
  });
});

describe("a week's days", () => {
  it('adds up protein, the first meal, protein before 5pm, workouts and cooks', () => {
    const days = weekStats(MON, '2026-12-01', data([meal(MON, 900, 20), meal(MON, 480, 30), meal(MON, 1100, 60)], { workoutDates: [MON], cookDates: [MON, MON] }));
    expect(days).toHaveLength(2);
    expect(days[0]).toEqual({ date: MON, proteinG: 110, meals: 3, firstMealG: 30, earlyG: 50, hit: true, workout: true, cooks: 2 });
    expect(days[1]).toEqual({ date: '2026-12-01', proteinG: 0, meals: 0, firstMealG: null, earlyG: 0, hit: false, workout: false, cooks: 0 });
  });
});

describe('experiments', () => {
  it('counts each one from the logs, up to its target', () => {
    const d = data([meal(MON, 480, 30), meal(MON, 700, 80), meal('2026-12-01', 480, 26), meal('2026-12-01', 1100, 90), meal('2026-12-02', 1100, 40)], {
      workoutDates: [MON, '2026-12-02'],
      cookDates: ['2026-12-01'],
    });
    const at = (key: Parameters<typeof experimentProgress>[0]['key']) => experimentProgress({ key, week: MON }, '2026-12-06', d);
    expect(at('steady')).toMatchObject({ done: 3, target: 5, hit: false });
    expect(at('strong_start')).toMatchObject({ done: 3, target: 3, hit: true });
    expect(at('front_load')).toMatchObject({ done: 1 });
    expect(at('protein_days')).toMatchObject({ done: 2, target: 4 });
    expect(at('train_refuel')).toMatchObject({ done: 1, target: 2 });
    expect(at('chef_week')).toMatchObject({ done: 1, target: 2 });
    const lots = data(Array.from({ length: 7 }, (_, i) => meal(`2026-12-0${i + 1}`.replace('2026-12-07', '2026-12-06'), 480, 30)));
    expect(experimentProgress({ key: 'strong_start', week: MON }, '2026-12-06', lots)).toMatchObject({ done: 3, hit: true });
    expect(experimentProgress({ key: 'steady', week: '2026-12-07' }, '2026-12-06', lots).done).toBe(0);
  });

  it('picks what would help most, never the one just tried', () => {
    expect(pickExperiment(weekStats(MON, '2026-12-06', data([meal(MON, 480, 10)])), 100, null)).toBe('steady');
    const steadyWeek = data([MON, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => meal(d, 1100, 50)));
    // Logged most days, all of it late: front-load it.
    expect(pickExperiment(weekStats(MON, '2026-12-06', steadyWeek), 100, null)).toBe('front_load');
    expect(pickExperiment(weekStats(MON, '2026-12-06', steadyWeek), 100, 'front_load')).toBe('protein_days');
    // Small first meals: strong starts.
    const smallStarts = data([MON, '2026-12-01', '2026-12-02', '2026-12-03'].flatMap((d) => [meal(d, 480, 10), meal(d, 700, 60)]));
    expect(pickExperiment(weekStats(MON, '2026-12-06', smallStarts), 100, null)).toBe('strong_start');
  });
});

describe('Sunday notes', () => {
  const week = data(
    [meal(MON, 480, 30, 'Greek yogurt'), meal(MON, 1100, 80, 'Steak'), meal('2026-12-02', 480, 30, 'Greek yogurt'), meal('2026-12-02', 700, 20, 'Wrap'), meal('2026-12-05', 600, 45, 'Greek yogurt')],
    { workoutDates: ['2026-12-02'] },
  );

  it('finds the best day, the MVP food, protein days and what worked', () => {
    const notes = sundayNotes({ today: '2026-12-07', appMinutes: 600, data: week, experiments: [], wins: [{ name: 'Burrito bowl', proteinG: 41, date: '2026-12-03' }, { name: 'Old', proteinG: 30, date: '2026-11-20' }] });
    expect(notes).toMatchObject({
      weekStart: MON,
      through: '2026-12-06',
      soFar: false,
      loggedDays: 3,
      proteinDays: 1,
      proteinG: 205,
      best: { date: MON, proteinG: 110 },
      mvp: { name: 'Greek yogurt', proteinG: 105, times: 3 },
      strongStarts: 3,
      workoutDays: 1,
      cooks: 0,
      wins: [{ name: 'Burrito bowl', proteinG: 41 }],
      tried: null,
      nextWeek: '2026-12-07',
    });
    expect(notes.latePct).toBe(39);
    expect(notes.next).not.toBeNull();
  });

  it('says how the experiment went, and offers nothing new once next week has one', () => {
    const notes = sundayNotes({
      today: '2026-12-07',
      appMinutes: 600,
      data: week,
      experiments: [
        { key: 'chef_week', week: '2026-12-07' },
        { key: 'strong_start', week: MON },
      ],
      wins: [],
    });
    expect(notes.tried).toMatchObject({ key: 'strong_start', done: 3, hit: true });
    expect(notes.next).toBeNull();
  });

  it('a quiet week still has notes, never a lecture', () => {
    const notes = weekNotes({ weekStart: MON, through: '2026-12-06', soFar: false, nextWeek: '2026-12-07' }, data([]), [], []);
    expect(notes).toMatchObject({ loggedDays: 0, best: null, mvp: null, latePct: null, next: 'steady' });
  });

  it('in the middle of a week with an experiment going, nothing new to try', () => {
    const frame = { weekStart: '2026-12-07', through: '2026-12-09', soFar: true, nextWeek: '2026-12-07' };
    expect(weekNotes(frame, data([]), [{ key: 'steady', week: '2026-12-07' }], []).next).toBeNull();
    expect(weekNotes(frame, data([]), [], []).next).toBe('steady');
  });
});
