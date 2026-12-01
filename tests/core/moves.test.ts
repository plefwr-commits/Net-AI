import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import { allXp, totalXp } from '@core/levels.ts';
import { bestsBeaten, buildMoves, favoriteWorkouts, POWER_XP, workoutXp } from '@core/moves.ts';
import { type WorkoutDay, workoutDaysFrom, type WorkoutRecord } from '@core/workouts.ts';

// Wednesday 2026-12-02; this week started Monday 2026-11-30.
const TODAY = '2026-12-02';
const day = (date: string, count: number, minutes: number, longest = minutes): WorkoutDay => ({ date, count, minutes, longest });
let n = 0;
const row = (over: Partial<WorkoutRecord> = {}): WorkoutRecord => ({
  id: `w${(n += 1)}`,
  date: TODAY,
  activity: 'run',
  intensity: 'moderate',
  minutes: 30,
  burnLow: 250,
  burnHigh: 370,
  burnLogged: 310,
  loggedAt: `${TODAY}T15:00:00.000Z`,
  ...over,
});

describe('Power Up XP', () => {
  it('gives 15 per Power Up, for up to 2 a day, on top of the meal XP', () => {
    expect(POWER_XP).toEqual({ perWorkout: 15, maxPerDay: 2 });
    expect(workoutXp([day('2026-11-30', 1, 30), day('2026-12-01', 3, 90)])).toBe(15 + 30);
    const days = [{ mealCount: 1, proteinG: 0, swapsMade: 0 }];
    expect(allXp({ days, workoutDays: [day(TODAY, 1, 30)] })).toBe(totalXp(days) + 15);
    expect(allXp({ days })).toBe(totalXp(days));
  });
});

describe('Your moves', () => {
  it("counts this week's minutes and Power Ups, against last week", () => {
    const moves = buildMoves([day('2026-11-24', 1, 40), day('2026-11-30', 1, 30), day(TODAY, 2, 50, 35)], TODAY);
    expect(moves.thisWeek).toEqual({ count: 3, minutes: 80 });
    expect(moves.lastWeekMinutes).toBe(40);
    expect(moves.total).toBe(4);
    expect(moves.week.map((d) => d.minutes)).toEqual([30, 0, 50, 0, 0, 0, 0]);
  });

  it('keeps a week streak through rest days, and this week never breaks it while it is still on', () => {
    // Three weeks in a row up to last week; nothing yet this week.
    const days = [day('2026-11-10', 1, 30), day('2026-11-17', 1, 30), day('2026-11-26', 1, 30)];
    expect(buildMoves(days, TODAY).weekStreak).toBe(3);
    expect(buildMoves([...days, day(TODAY, 1, 30)], TODAY).weekStreak).toBe(4);
    // A gap week ends it, but the best is kept.
    const gap = buildMoves([day('2026-10-27', 1, 30), day('2026-11-03', 1, 30), day('2026-11-17', 1, 30)], TODAY);
    expect(gap.weekStreak).toBe(0);
    expect(gap.bests.bestWeekStreak).toBe(2);
  });

  it('finds the personal bests and the day each was first set', () => {
    const moves = buildMoves([day('2026-11-03', 2, 70, 60), day('2026-11-04', 1, 30), day('2026-12-01', 1, 90)], TODAY);
    expect(moves.bests).toMatchObject({ longest: 90, bestDayMinutes: 90, bestWeekCount: 3 });
    expect(moves.bestsSetOn).toEqual({ longest: '2026-12-01', bestDayMinutes: '2026-12-01', bestWeekCount: '2026-11-02' });
    expect(buildMoves([], TODAY).bestsSetOn).toEqual({ longest: null, bestDayMinutes: null, bestWeekCount: null });
  });

  it('a first Power Up sets the bests; only a later one can beat them', () => {
    const none = buildMoves([], TODAY).bests;
    const first = buildMoves([day(TODAY, 1, 30)], TODAY).bests;
    const longer = buildMoves([day('2026-12-01', 1, 30), day(TODAY, 1, 45)], TODAY).bests;
    expect(bestsBeaten(none, first)).toEqual([]);
    expect(bestsBeaten(first, longer)).toEqual(['longest', 'bestDayMinutes', 'bestWeekCount']);
  });

  it('lists your workouts by how often you do them, then how recently', () => {
    const favs = favoriteWorkouts([
      row({ activity: 'walk', minutes: 30, loggedAt: '2026-11-20T10:00:00Z' }),
      row({ activity: 'run', minutes: 30, loggedAt: '2026-11-25T10:00:00Z' }),
      row({ activity: 'run', minutes: 30, loggedAt: '2026-12-01T10:00:00Z' }),
      row({ activity: 'yoga', minutes: 45, intensity: 'easy', loggedAt: '2026-12-02T10:00:00Z' }),
    ]);
    expect(favs.map((f) => [f.key, f.times])).toEqual([
      ['run-30-moderate', 2],
      ['yoga-45-easy', 1],
      ['walk-30-moderate', 1],
    ]);
  });
});

describe('workout days in Home data', () => {
  it("keeps the server's older days and rebuilds the recent ones from rows, with what's waiting to send", () => {
    const server = {
      ...emptyServerSnapshot('2026-12-02T18:00:00.000Z'),
      workoutDays: [day('2026-09-01', 2, 80, 60), day('2026-12-01', 1, 20)],
      recentWorkouts: [row({ id: 'a', date: '2026-12-01', minutes: 20 })],
    };
    const merged = mergeLocal(server, [{ kind: 'workout_insert', workout: row({ id: 'b', date: TODAY, minutes: 50 }) }], 'America/Chicago');
    expect(merged.workoutDays).toEqual([day('2026-09-01', 2, 80, 60), day('2026-12-01', 1, 20), day(TODAY, 1, 50)]);
    const deleted = mergeLocal(server, [{ kind: 'workout_delete', workoutId: 'a' }], 'America/Chicago');
    expect(deleted.workoutDays).toEqual([day('2026-09-01', 2, 80, 60)]);
  });

  it('groups rows into days', () => {
    expect(workoutDaysFrom([row({ minutes: 20 }), row({ minutes: 40 }), row({ date: '2026-12-01', minutes: 15 })])).toEqual([
      day('2026-12-01', 1, 15),
      day(TODAY, 2, 60, 40),
    ]);
  });
});
