// Logging and deleting workouts. Both are optimistic, like meals: Home's max
// moves at once and the save goes through the outbox in the background.

import { randomUUID } from 'expo-crypto';

import { toAppDay } from '@core/days.ts';
import { type DistanceBest, distanceBests, distanceBestsBeaten, isDistanceActivity } from '@core/distanceBests.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { type BestKey, bestsBeaten, buildMoves, type PersonalBests } from '@core/moves.ts';
import { burnFromMet, NOTE_MAX } from '@core/workoutText.ts';
import { estimateBurn, type Intensity, isValidMinutes, type WorkoutActivity, type WorkoutRecord } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox } from '@/offline/index.ts';
import { createStore } from '@/state/store.ts';

export interface NewWorkout {
  activity: WorkoutActivity;
  intensity: Intensity;
  minutes: number;
  weightKg: number;
  /** Stage 12, described in words: the MET it was read as, and the words. */
  met?: number;
  note?: string;
  /** Stage 13: the distance the words gave, in km (kept for runs, walks, hikes, rides and swims). */
  distanceKm?: number | null;
}

/** The last workout logged on this phone: Home pulses the rings once for it. */
export const lastWorkoutStore = createStore<{ workoutId: string; at: number } | null>(null);

/** Personal bests a Power Up just beat (Stage 10, and Stage 13's pace and distance): Home celebrates them once. */
export const newBestStore = createStore<{ workoutId: string; keys: BestKey[]; bests: PersonalBests; distance?: DistanceBest[] } | null>(null);

/** The bests from everything Home knows, with what's waiting to send. */
function currentBests(): { bests: PersonalBests; distance: DistanceBest[] } | null {
  const server = homeDataStore.get().server;
  const outbox = getOutbox();
  if (!server || !outbox) return null;
  const timeZone = deviceTimeZone();
  const merged = mergeLocal(server, outbox.ops(), timeZone);
  return { bests: buildMoves(merged.workoutDays, toAppDay(Date.now(), timeZone).date).bests, distance: distanceBests(merged.distanceWorkouts) };
}

/** A believable distance for an activity that has one, to the hundredth of a km; otherwise null. */
function keptDistance(activity: WorkoutActivity, km: number | null | undefined): number | null {
  if (!isDistanceActivity(activity) || km === null || km === undefined || !Number.isFinite(km) || km <= 0 || km > 400) return null;
  return Math.round(km * 100) / 100;
}

export function buildWorkout(input: NewWorkout, nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): WorkoutRecord {
  const burn = input.met !== undefined ? burnFromMet(input.met, input.weightKg, input.minutes) : estimateBurn(input);
  const note = input.note?.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) || null;
  return {
    id: randomUUID(),
    date: toAppDay(nowMs, timeZone).date,
    activity: input.activity,
    intensity: input.intensity,
    minutes: input.minutes,
    burnLow: burn.low,
    burnHigh: burn.high,
    burnLogged: burn.logged,
    loggedAt: new Date(nowMs).toISOString(),
    note,
    distanceKm: keptDistance(input.activity, input.distanceKm),
  };
}

export function logWorkout(input: NewWorkout): WorkoutRecord | null {
  const outbox = getOutbox();
  if (!outbox || !isValidMinutes(input.minutes)) return null;
  const workout = buildWorkout(input);
  const before = currentBests();
  outbox.enqueue({ kind: 'workout_insert', workout });
  const after = currentBests();
  const beaten = before && after ? bestsBeaten(before.bests, after.bests) : [];
  const beatenDistance = before && after ? distanceBestsBeaten(before.distance, after.distance, workout.id) : [];
  track('workout_logged', {
    activity: workout.activity,
    intensity: workout.intensity,
    minutes: workout.minutes,
    ...(beaten.length ? { best: beaten.join(',') } : {}),
    ...(beatenDistance.length ? { distanceBest: beatenDistance.map((b) => `${b.activity}_${b.kind}`).join(',') } : {}),
    ...(input.met !== undefined ? { described: true } : {}),
  });
  if (after && (beaten.length > 0 || beatenDistance.length > 0)) {
    newBestStore.set({ workoutId: workout.id, keys: beaten, bests: after.bests, distance: beatenDistance });
  }
  lastWorkoutStore.set({ workoutId: workout.id, at: Date.now() });
  return workout;
}

/** It stops adding to the day's max at once. */
export function deleteWorkout(workoutId: string): void {
  getOutbox()?.enqueue({ kind: 'workout_delete', workoutId });
  track('workout_deleted');
}
