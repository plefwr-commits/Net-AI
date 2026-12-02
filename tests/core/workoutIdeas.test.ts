import { BUILT_IN_WORKOUTS, minutesToLog, pickWorkouts, WORKOUT_FOCUSES, WORKOUT_PLACES, workoutSteps } from '@core/workoutIdeas.ts';
import { WORKOUT_ACTIVITIES } from '@core/workouts.ts';

describe('ready-made workouts', () => {
  it('are all complete: unique keys, real activities, moves with amounts', () => {
    expect(new Set(BUILT_IN_WORKOUTS.map((w) => w.key)).size).toBe(BUILT_IN_WORKOUTS.length);
    for (const w of BUILT_IN_WORKOUTS) {
      expect(WORKOUT_ACTIVITIES).toContain(w.activity);
      expect(w.moves.length).toBeGreaterThanOrEqual(2);
      expect(w.moves.every((m) => m.name && m.detail && (m.seconds === null || m.seconds > 0))).toBe(true);
    }
  });

  it('cover every place, and every focus at home', () => {
    for (const place of WORKOUT_PLACES) expect(BUILT_IN_WORKOUTS.some((w) => w.place === place)).toBe(true);
    for (const focus of WORKOUT_FOCUSES) expect(BUILT_IN_WORKOUTS.some((w) => w.place === 'home' && w.focus === focus)).toBe(true);
  });

  it('are picked by place first, then focus, then time', () => {
    expect(pickWorkouts({ minutes: 20, place: 'home', focus: 'strength' })[0].key).toBe('living-room-strength');
    expect(pickWorkouts({ minutes: 45, place: 'gym', focus: 'strength' }).map((w) => w.place)).toEqual(['gym', 'gym', 'gym']);
    expect(pickWorkouts({ minutes: 10, place: 'outside', focus: 'mobility' })[0].key).toBe('outdoor-stretch');
  });

  it('are gentle only when asked: easy ones and walks', () => {
    const gentle = pickWorkouts({ minutes: 20, place: 'home', focus: 'cardio', gentle: true }, 10);
    expect(gentle.every((w) => w.intensity === 'easy' || w.activity === 'walk')).toBe(true);
  });
});

describe('playing a workout', () => {
  it('runs every move, round by round', () => {
    const steps = workoutSteps({ rounds: 2, moves: [{ name: 'A', detail: '10', seconds: null }, { name: 'B', detail: '30 sec', seconds: 30 }] });
    expect(steps.map((s) => [s.move.name, s.round, s.index])).toEqual([
      ['A', 1, 0],
      ['B', 1, 1],
      ['A', 2, 2],
      ['B', 2, 3],
    ]);
  });

  it('logs the minutes it really took: at least 5, at most half again the plan', () => {
    expect(minutesToLog(20, 18 * 60_000 + 5_000)).toBe(19);
    expect(minutesToLog(20, 60_000)).toBe(5);
    expect(minutesToLog(20, 90 * 60_000)).toBe(30);
  });
});
