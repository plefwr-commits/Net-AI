// Stage 3's workout burn. A workout is logged with an activity, minutes and how
// hard it was; its burn is estimated from MET values (Compendium of Physical
// Activities), never by AI. A share of the day's logged burn (burn_share, 50%
// unless changed) is added to that day's max, or target for Gain. Workouts
// only ever add: nothing here can lower a number.

import type { LocalDate } from './types.ts';

export const WORKOUT_ACTIVITIES = ['walk', 'run', 'bike', 'strength', 'swim', 'yoga', 'hiit', 'sports', 'dance', 'hike', 'other'] as const;
export type WorkoutActivity = (typeof WORKOUT_ACTIVITIES)[number];

export const INTENSITIES = ['easy', 'moderate', 'hard'] as const;
export type Intensity = (typeof INTENSITIES)[number];

/** METs by activity and effort (Compendium of Physical Activities, rounded). */
export const MET: Record<WorkoutActivity, Record<Intensity, number>> = {
  walk: { easy: 2.8, moderate: 3.5, hard: 5.0 },
  run: { easy: 7.0, moderate: 9.8, hard: 11.5 },
  bike: { easy: 4.0, moderate: 6.8, hard: 10.0 },
  strength: { easy: 3.5, moderate: 5.0, hard: 6.0 },
  swim: { easy: 5.0, moderate: 7.0, hard: 9.8 },
  yoga: { easy: 2.5, moderate: 3.0, hard: 4.0 },
  hiit: { easy: 5.0, moderate: 7.0, hard: 8.0 },
  sports: { easy: 4.0, moderate: 6.0, hard: 8.0 },
  dance: { easy: 3.0, moderate: 5.0, hard: 7.3 },
  hike: { easy: 4.5, moderate: 6.0, hard: 7.8 },
  other: { easy: 3.0, moderate: 4.5, hard: 6.5 },
};

export const WORKOUT_MINUTES = { min: 5, max: 300 } as const;
/** The range shown around the estimate (activity trackers and METs both run high or low). */
export const BURN_RANGE = { low: 0.8, high: 1.2 } as const;
/** Percent of logged burn added to the day's max, unless the user changes it. */
export const DEFAULT_BURN_SHARE = 50;
/** What Settings offers: Off, Half, All. */
export const BURN_SHARE_OPTIONS = [0, 50, 100] as const;
const ROUND = 10;

/** Stage 13: a Power Up with a distance, for pace and distance bests. */
export interface DistanceWorkout {
  id: string;
  date: LocalDate;
  activity: WorkoutActivity;
  minutes: number;
  distanceKm: number;
}

export interface WorkoutRecord {
  /** Made on the phone, so a retried save never creates a duplicate. */
  id: string;
  /** The app day it was logged on (the day starts at 2am). */
  date: LocalDate;
  activity: WorkoutActivity;
  intensity: Intensity;
  minutes: number;
  burnLow: number;
  burnHigh: number;
  /** The middle of the range: what counts toward the day. */
  burnLogged: number;
  loggedAt: string;
  /** Stage 12: the words of a Power Up described by hand (null for picked ones). */
  note?: string | null;
  /** Stage 13: the distance a described Power Up gave, in km (null when it gave none). */
  distanceKm?: number | null;
}

export interface BurnEstimate {
  low: number;
  high: number;
  logged: number;
}

const roundTo = (n: number) => Math.round(n / ROUND) * ROUND;

export function isValidMinutes(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= WORKOUT_MINUTES.min && minutes <= WORKOUT_MINUTES.max;
}

/**
 * Net burn: (MET - 1) x kg x hours. The resting 1 MET is already in the
 * day's numbers, so only the extra counts.
 */
export function estimateBurn(input: { activity: WorkoutActivity; intensity: Intensity; minutes: number; weightKg: number }): BurnEstimate {
  const net = Math.max(0, (MET[input.activity][input.intensity] - 1) * input.weightKg * (input.minutes / 60));
  return { low: roundTo(net * BURN_RANGE.low), high: roundTo(net * BURN_RANGE.high), logged: roundTo(net) };
}

/** What a day's workouts add to its max (or target). Never negative. */
export function workoutBonusKcal(burnLogged: number, burnShare: number): number {
  const share = Math.min(100, Math.max(0, burnShare));
  return roundTo((Math.max(0, burnLogged) * share) / 100);
}

/** The total logged burn on one app day. */
/** One app day's workouts, over all history (Stage 10): Power Up XP, bests and the Mover badge. */
export interface WorkoutDay {
  date: LocalDate;
  count: number;
  minutes: number;
  /** The longest single workout that day, in minutes. */
  longest: number;
}

/** Workout rows grouped into days. */
export function workoutDaysFrom(workouts: Iterable<Pick<WorkoutRecord, 'date' | 'minutes'>>): WorkoutDay[] {
  const byDate = new Map<LocalDate, WorkoutDay>();
  for (const w of workouts) {
    const day = byDate.get(w.date) ?? { date: w.date, count: 0, minutes: 0, longest: 0 };
    day.count += 1;
    day.minutes += w.minutes;
    day.longest = Math.max(day.longest, w.minutes);
    byDate.set(w.date, day);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function burnOnDay(workouts: Iterable<Pick<WorkoutRecord, 'date' | 'burnLogged'>>, date: LocalDate): number {
  let total = 0;
  for (const w of workouts) if (w.date === date) total += w.burnLogged;
  return total;
}

export function isWorkoutActivity(value: unknown): value is WorkoutActivity {
  return typeof value === 'string' && (WORKOUT_ACTIVITIES as readonly string[]).includes(value);
}

export function isIntensity(value: unknown): value is Intensity {
  return typeof value === 'string' && (INTENSITIES as readonly string[]).includes(value);
}
