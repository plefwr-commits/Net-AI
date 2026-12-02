// Stage 13: pace and distance personal bests, from Power Ups described with a
// distance ("ran 5k in 28 min"). Farthest for every activity that has a
// distance; fastest for runs, walks and hikes (pace, minutes per km) and rides
// (speed). Distance and time only: nothing here is about calories, and nothing
// rewards eating less.

import type { LocalDate } from './types.ts';
import type { DistanceWorkout, WorkoutActivity } from './workouts.ts';

/** Kilometers in a mile, for showing distances, paces and speeds in US units. */
export const KM_PER_MILE = 1.609344;

export type DistanceActivity = 'run' | 'walk' | 'hike' | 'bike' | 'swim';
export const DISTANCE_ACTIVITIES: readonly DistanceActivity[] = ['run', 'walk', 'hike', 'bike', 'swim'];

export function isDistanceActivity(activity: WorkoutActivity): activity is DistanceActivity {
  return (DISTANCE_ACTIVITIES as readonly string[]).includes(activity);
}

export type DistanceBestKind = 'farthest' | 'fastest';

export interface DistanceBest {
  activity: DistanceActivity;
  kind: DistanceBestKind;
  /** Farthest: km. Fastest: minutes per km for runs, walks and hikes; km/h for rides. */
  value: number;
  workoutId: string;
  date: LocalDate;
}

/** A pace only counts over a real distance, and only if a person could do it. */
const FASTEST = {
  run: { minKm: 1, limit: (pace: number) => pace >= 2.5 },
  walk: { minKm: 1, limit: (pace: number) => pace >= 5 },
  hike: { minKm: 1, limit: (pace: number) => pace >= 5 },
  bike: { minKm: 3, limit: (kmh: number) => kmh <= 70 },
} as const;

/** Rides are fastest by speed; everything else by pace (lower is faster). */
export const bySpeed = (activity: DistanceActivity) => activity === 'bike';

export function paceOf(w: Pick<DistanceWorkout, 'minutes' | 'distanceKm'>): number {
  return w.minutes / w.distanceKm;
}

export function speedOf(w: Pick<DistanceWorkout, 'minutes' | 'distanceKm'>): number {
  return w.distanceKm / (w.minutes / 60);
}

/** Every pace and distance best, in DISTANCE_ACTIVITIES order, farthest before fastest. Ties go to the earlier one. */
export function distanceBests(workouts: readonly DistanceWorkout[]): DistanceBest[] {
  const sorted = [...workouts].filter((w) => w.distanceKm > 0 && w.minutes > 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const out: DistanceBest[] = [];
  for (const activity of DISTANCE_ACTIVITIES) {
    const mine = sorted.filter((w) => w.activity === activity);
    if (mine.length === 0) continue;
    const far = mine.reduce((best, w) => (w.distanceKm > best.distanceKm ? w : best));
    out.push({ activity, kind: 'farthest', value: far.distanceKm, workoutId: far.id, date: far.date });
    if (activity === 'swim') continue;
    const rule = FASTEST[activity];
    const timed = mine.filter((w) => w.distanceKm >= rule.minKm && rule.limit(bySpeed(activity) ? speedOf(w) : paceOf(w)));
    if (timed.length === 0) continue;
    const fast = bySpeed(activity)
      ? timed.reduce((best, w) => (speedOf(w) > speedOf(best) ? w : best))
      : timed.reduce((best, w) => (paceOf(w) < paceOf(best) ? w : best));
    out.push({ activity, kind: 'fastest', value: bySpeed(activity) ? speedOf(fast) : paceOf(fast), workoutId: fast.id, date: fast.date });
  }
  return out;
}

/**
 * The bests a new Power Up beat: ones it now holds that already existed before
 * (a first one sets a best, it doesn't beat one), like Stage 10's bests.
 */
export function distanceBestsBeaten(before: readonly DistanceBest[], after: readonly DistanceBest[], workoutId: string): DistanceBest[] {
  return after.filter(
    (b) => b.workoutId === workoutId && before.some((p) => p.activity === b.activity && p.kind === b.kind && p.workoutId !== workoutId),
  );
}

/** What a workout described right now would beat, before it's logged (Power Up shows it live). */
export function wouldBeat(workouts: readonly DistanceWorkout[], candidate: Omit<DistanceWorkout, 'id' | 'date'>): DistanceBestKind[] {
  if (!isDistanceActivity(candidate.activity) || candidate.distanceKm <= 0 || candidate.minutes <= 0) return [];
  const id = '__described__';
  // Dated after everything, so a tie never counts as beating.
  const after = distanceBests([...workouts, { ...candidate, id, date: '9999-12-31' }]);
  return distanceBestsBeaten(distanceBests(workouts), after, id).map((b) => b.kind);
}
