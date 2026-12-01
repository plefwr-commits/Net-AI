// Logging and deleting workouts. Both are optimistic, like meals: Home's max
// moves at once and the save goes through the outbox in the background.

import { randomUUID } from 'expo-crypto';

import { toAppDay } from '@core/days.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { type BestKey, bestsBeaten, buildMoves, type PersonalBests } from '@core/moves.ts';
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
}

/** The last workout logged on this phone: Home pulses the rings once for it. */
export const lastWorkoutStore = createStore<{ workoutId: string; at: number } | null>(null);

/** Personal bests a Power Up just beat (Stage 10): Home celebrates them once. */
export const newBestStore = createStore<{ workoutId: string; keys: BestKey[]; bests: PersonalBests } | null>(null);

/** The bests from everything Home knows, with what's waiting to send. */
function currentBests(): PersonalBests | null {
  const server = homeDataStore.get().server;
  const outbox = getOutbox();
  if (!server || !outbox) return null;
  const timeZone = deviceTimeZone();
  return buildMoves(mergeLocal(server, outbox.ops(), timeZone).workoutDays, toAppDay(Date.now(), timeZone).date).bests;
}

export function buildWorkout(input: NewWorkout, nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): WorkoutRecord {
  const burn = estimateBurn(input);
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
  };
}

export function logWorkout(input: NewWorkout): WorkoutRecord | null {
  const outbox = getOutbox();
  if (!outbox || !isValidMinutes(input.minutes)) return null;
  const workout = buildWorkout(input);
  const before = currentBests();
  outbox.enqueue({ kind: 'workout_insert', workout });
  const after = currentBests();
  const beaten = before && after ? bestsBeaten(before, after) : [];
  track('workout_logged', { activity: workout.activity, intensity: workout.intensity, minutes: workout.minutes, ...(beaten.length ? { best: beaten.join(',') } : {}) });
  if (after && beaten.length > 0) newBestStore.set({ workoutId: workout.id, keys: beaten, bests: after });
  lastWorkoutStore.set({ workoutId: workout.id, at: Date.now() });
  return workout;
}

/** It stops adding to the day's max at once. */
export function deleteWorkout(workoutId: string): void {
  getOutbox()?.enqueue({ kind: 'workout_delete', workoutId });
  track('workout_deleted');
}
