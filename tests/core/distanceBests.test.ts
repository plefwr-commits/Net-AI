import { distanceBests, distanceBestsBeaten, wouldBeat } from '@core/distanceBests.ts';
import type { DistanceWorkout } from '@core/workouts.ts';

let n = 0;
const w = (activity: DistanceWorkout['activity'], distanceKm: number, minutes: number, date = '2026-11-01'): DistanceWorkout => ({
  id: `w${++n}`,
  date,
  activity,
  distanceKm,
  minutes,
});

describe('pace and distance bests', () => {
  it('finds the farthest and the fastest per activity', () => {
    const fiveK = w('run', 5, 28, '2026-11-01');
    const tenK = w('run', 10, 62, '2026-11-08');
    const quick = w('run', 3, 15, '2026-11-15'); // 5:00 /km
    const ride = w('bike', 30, 60, '2026-11-02'); // 30 km/h
    const swim = w('swim', 1.5, 40, '2026-11-03');
    const bests = distanceBests([fiveK, tenK, quick, ride, swim]);
    expect(bests.map((b) => [b.activity, b.kind, Math.round(b.value * 100) / 100, b.workoutId])).toEqual([
      ['run', 'farthest', 10, tenK.id],
      ['run', 'fastest', 5, quick.id],
      ['bike', 'farthest', 30, ride.id],
      ['bike', 'fastest', 30, ride.id],
      ['swim', 'farthest', 1.5, swim.id], // no fastest for swims
    ]);
  });

  it('ignores paces over too short a distance, or faster than a person can go', () => {
    const real = w('run', 5, 30);
    const tooShort = w('run', 0.4, 1); // 2:30 /km over 400 m
    const impossible = w('run', 10, 15); // 1:30 /km
    const ride = w('bike', 2, 3); // 40 km/h for 2 km
    const bests = distanceBests([real, tooShort, impossible, ride]);
    expect(bests.find((b) => b.activity === 'run' && b.kind === 'fastest')?.workoutId).toBe(real.id);
    expect(bests.find((b) => b.activity === 'bike' && b.kind === 'fastest')).toBeUndefined();
  });

  it('gives a tie to the earlier Power Up', () => {
    const first = w('walk', 4, 48, '2026-11-01');
    const again = w('walk', 4, 48, '2026-11-09');
    const bests = distanceBests([again, first]);
    expect(bests.map((b) => b.workoutId)).toEqual([first.id, first.id]);
  });

  it('beats a best only when one existed before', () => {
    const old = w('run', 5, 30, '2026-11-01');
    const faster = w('run', 5, 27, '2026-11-10');
    const before = distanceBests([old]);
    const after = distanceBests([old, faster]);
    expect(distanceBestsBeaten(before, after, faster.id).map((b) => b.kind)).toEqual(['fastest']);
    const first = w('hike', 8, 150);
    expect(distanceBestsBeaten([], distanceBests([first]), first.id)).toEqual([]);
  });

  it('says what a described Power Up would beat, before it is logged', () => {
    const history = [w('run', 5, 30), w('run', 8, 50)];
    expect(wouldBeat(history, { activity: 'run', distanceKm: 10, minutes: 70 })).toEqual(['farthest']);
    expect(wouldBeat(history, { activity: 'run', distanceKm: 5, minutes: 27 })).toEqual(['fastest']);
    expect(wouldBeat(history, { activity: 'run', distanceKm: 12, minutes: 66 })).toEqual(['farthest', 'fastest']);
    expect(wouldBeat(history, { activity: 'run', distanceKm: 5, minutes: 30 })).toEqual([]); // a tie
    expect(wouldBeat(history, { activity: 'bike', distanceKm: 20, minutes: 40 })).toEqual([]); // a first ride sets, doesn't beat
    expect(wouldBeat(history, { activity: 'strength', distanceKm: 5, minutes: 40 })).toEqual([]);
  });
});
