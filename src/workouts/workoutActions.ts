// Logging and deleting workouts. Both are optimistic, like meals: Home's max
// moves at once and the save goes through the outbox in the background.

import { randomUUID } from 'expo-crypto';

import { toAppDay } from '@core/days.ts';
import { estimateBurn, type Intensity, isValidMinutes, type WorkoutActivity, type WorkoutRecord } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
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
  outbox.enqueue({ kind: 'workout_insert', workout });
  track('workout_logged', { activity: workout.activity, intensity: workout.intensity, minutes: workout.minutes });
  lastWorkoutStore.set({ workoutId: workout.id, at: Date.now() });
  return workout;
}

/** It stops adding to the day's max at once. */
export function deleteWorkout(workoutId: string): void {
  getOutbox()?.enqueue({ kind: 'workout_delete', workoutId });
  track('workout_deleted');
}
