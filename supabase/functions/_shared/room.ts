// The calorie room and protein gap both AI suggestions (What fits next, the Meal
// ideas deck) work from. The phone sends what it has eaten today, including
// meals still saving, and what today's workouts added, so the suggestions match
// what the user sees.

import { computeTargets, type Targets } from './core/nutrition.ts';
import { isAtOrOverMax } from './core/status.ts';
import type { BodyProfile, LocalDate } from './core/types.ts';
import { clampNumber } from './http.ts';

/** A ceiling on the workout bonus the phone can claim. */
export const MAX_WORKOUT_BONUS_KCAL = 3000;
/** Below this much room, suggestions are light options rather than fits. */
export const MIN_ROOM_FOR_FIT_KCAL = 150;
/** A suggestion over the room by more than this isn't one that "fits". */
export const FIT_TOLERANCE_KCAL = 25;

export interface Room {
  targets: Targets;
  eatenKcal: number;
  proteinGapG: number;
  atOrOverMax: boolean;
  /** Calories still open under the max, or still to go to the target (0 if none). */
  roomKcal: number;
  /** Each suggestion must fit the room (a max with real room in it). */
  mustFit: boolean;
}

export function roomFor(profile: BodyProfile, today: LocalDate, body: Record<string, unknown>): Room {
  const bonus = clampNumber(body.workout_bonus_kcal, 0, MAX_WORKOUT_BONUS_KCAL, 0);
  const base = computeTargets(profile, today);
  const targets = { ...base, calories: base.calories + Math.round(bonus) };
  const eatenKcal = clampNumber(body.eaten_kcal, 0, 30_000, 0);
  const eatenProtein = clampNumber(body.eaten_protein_g, 0, 2_000, 0);
  const atOrOverMax = isAtOrOverMax(targets.mode, targets.calories, eatenKcal);
  const roomKcal = Math.max(0, targets.calories - eatenKcal);
  return {
    targets,
    eatenKcal,
    proteinGapG: Math.max(0, targets.proteinG - eatenProtein),
    atOrOverMax,
    roomKcal,
    mustFit: targets.mode === 'max' && !atOrOverMax && roomKcal >= MIN_ROOM_FOR_FIT_KCAL,
  };
}

/** Whether a suggestion's calories fit the room (always true when nothing has to fit). */
export function fitsRoom(room: Room, calories: number): boolean {
  return !room.mustFit || calories <= room.roomKcal + FIT_TOLERANCE_KCAL;
}
