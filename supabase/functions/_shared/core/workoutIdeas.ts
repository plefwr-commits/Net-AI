// Workout ideas (Stage 20): ready-made workouts for a time, a place and a
// focus, and the shape of the ones the AI builds. Each has its moves (timed or
// by reps) and rounds, and logs as a Power Up with an activity and intensity,
// so its burn comes from the app's MET table, never from the AI.

import { speaking } from './contentLanguage.ts';
import { WORKOUTS_ES } from './es/workouts.ts';
import type { Intensity, WorkoutActivity } from './workouts.ts';

export const WORKOUT_PLACES = ['home', 'gym', 'outside'] as const;
export type WorkoutPlace = (typeof WORKOUT_PLACES)[number];
export const WORKOUT_FOCUSES = ['full', 'strength', 'cardio', 'core', 'mobility'] as const;
export type WorkoutFocus = (typeof WORKOUT_FOCUSES)[number];
export const WORKOUT_LENGTHS = [10, 20, 30, 45] as const;
export type WorkoutLength = (typeof WORKOUT_LENGTHS)[number];

export interface WorkoutMove {
  name: string;
  /** "12 reps", "3 x 10 each side", "40 sec, then 20 sec rest". */
  detail: string;
  /** Timed moves count down; null for reps. */
  seconds: number | null;
  /** How to do it, in a line (the moves of her stage). */
  how?: string;
  /** The app's own move (core/stageMoveList.ts), when it is exactly that one: its drawing goes by it. */
  key?: string;
}

export interface WorkoutIdea {
  key: string;
  name: string;
  hook: string;
  place: WorkoutPlace;
  focus: WorkoutFocus;
  minutes: number;
  activity: WorkoutActivity;
  intensity: Intensity;
  /** How many times through the moves. */
  rounds: number;
  moves: WorkoutMove[];
}

const t = (name: string, seconds: number, detail = `${seconds} sec`): WorkoutMove => ({ name, detail, seconds });
const r = (name: string, detail: string): WorkoutMove => ({ name, detail, seconds: null });

const WORKOUT_TEXT = new Set(['name', 'hook', 'detail']);

/** The ready-made workouts, in the app's language. */
export const BUILT_IN_WORKOUTS: readonly WorkoutIdea[] = ([
  {
    key: 'wake-up-10', name: 'Ten minute wake-up', hook: 'Every muscle awake, no gear', place: 'home', focus: 'full', minutes: 10, activity: 'hiit', intensity: 'moderate', rounds: 2,
    moves: [t('Jumping jacks', 40), t('Bodyweight squats', 40), t('Push-ups (knees are fine)', 40), t('Reverse lunges', 40), t('Plank', 40), t('Rest', 60)],
  },
  {
    key: 'living-room-strength', name: 'Living room strength', hook: 'Build muscle with just the floor', place: 'home', focus: 'strength', minutes: 20, activity: 'strength', intensity: 'moderate', rounds: 3,
    moves: [r('Squats', '15 reps'), r('Push-ups', '10 reps'), r('Glute bridges', '15 reps'), r('Split squats', '10 each side'), r('Superman holds', '12 reps'), t('Rest', 60)],
  },
  {
    key: 'core-ten', name: 'Core in ten', hook: 'A stronger middle in ten minutes', place: 'home', focus: 'core', minutes: 10, activity: 'strength', intensity: 'moderate', rounds: 2,
    moves: [t('Plank', 45), t('Dead bugs', 45), t('Side plank, left', 30), t('Side plank, right', 30), t('Bicycle crunches', 45), t('Hollow hold', 30), t('Rest', 45)],
  },
  {
    key: 'mobility-reset', name: 'Mobility reset', hook: 'Loosen up hips, back and shoulders', place: 'home', focus: 'mobility', minutes: 10, activity: 'yoga', intensity: 'easy', rounds: 2,
    moves: [t('Cat cow', 60), t("World's greatest stretch", 60), t('Hip flexor stretch', 60), t('Thread the needle', 60), t("Child's pose", 60)],
  },
  {
    key: 'sweat-20', name: 'Twenty minute sweat', hook: 'Heart pumping intervals', place: 'home', focus: 'cardio', minutes: 20, activity: 'hiit', intensity: 'hard', rounds: 4,
    moves: [t('High knees', 40, '40 sec, then 20 sec rest'), t('Burpees', 40, '40 sec, then 20 sec rest'), t('Mountain climbers', 40, '40 sec, then 20 sec rest'), t('Squat jumps', 40, '40 sec, then 20 sec rest'), t('Skaters', 40, '40 sec, then 20 sec rest')],
  },
  {
    key: 'full-body-30', name: 'Full body thirty', hook: 'Strength and sweat in one', place: 'home', focus: 'full', minutes: 30, activity: 'strength', intensity: 'moderate', rounds: 3,
    moves: [r('Squats', '15 reps'), r('Push-ups', '12 reps'), r('Reverse lunges', '12 each side'), t('Plank', 45), r('Glute bridges', '15 reps'), t('Jumping jacks', 60), t('Rest', 90)],
  },
  {
    key: 'gym-push-pull', name: 'Push and pull', hook: 'Chest, back and shoulders, done right', place: 'gym', focus: 'strength', minutes: 45, activity: 'strength', intensity: 'moderate', rounds: 1,
    moves: [r('Bench press', '4 x 8'), r('Lat pulldown', '4 x 10'), r('Dumbbell shoulder press', '3 x 10'), r('Seated cable row', '3 x 12'), r('Cable face pulls', '3 x 15'), t('Plank', 45, '3 x 45 sec')],
  },
  {
    key: 'gym-legs', name: 'Leg day', hook: 'Strong legs, strong everything', place: 'gym', focus: 'strength', minutes: 45, activity: 'strength', intensity: 'hard', rounds: 1,
    moves: [r('Goblet squat', '4 x 10'), r('Romanian deadlift', '4 x 10'), r('Leg press', '3 x 12'), r('Walking lunges', '3 x 12 each side'), r('Calf raises', '3 x 15')],
  },
  {
    key: 'gym-full-30', name: 'Gym full body', hook: 'Five big lifts, thirty minutes', place: 'gym', focus: 'full', minutes: 30, activity: 'strength', intensity: 'moderate', rounds: 1,
    moves: [r('Deadlift', '3 x 8'), r('Dumbbell bench press', '3 x 10'), r('Goblet squat', '3 x 12'), r('Cable row', '3 x 12'), t('Farmer carry', 40, '3 x 40 sec')],
  },
  {
    key: 'gym-cardio-20', name: 'Cardio machine mix', hook: 'Rower, bike and an incline walk', place: 'gym', focus: 'cardio', minutes: 20, activity: 'bike', intensity: 'moderate', rounds: 1,
    moves: [t('Rower, easy pace', 300, '5 min'), t('Bike: 30 sec fast, 30 sec easy', 480, '8 min'), t('Incline walk', 420, '7 min')],
  },
  {
    key: 'gym-core-20', name: 'Core and carry', hook: 'Rock solid core with a few machines', place: 'gym', focus: 'core', minutes: 20, activity: 'strength', intensity: 'moderate', rounds: 3,
    moves: [r('Cable woodchops', '10 each side'), r('Hanging knee raises', '10 reps'), r('Pallof press', '10 each side'), t('Suitcase carry', 40), t('Rest', 60)],
  },
  {
    key: 'run-walk-20', name: 'Run walk intervals', hook: 'The easiest way into running', place: 'outside', focus: 'cardio', minutes: 20, activity: 'run', intensity: 'moderate', rounds: 1,
    moves: [t('Brisk walk', 180, '3 min'), t('Run 2 min, walk 1 min', 900, '15 min, 5 times through'), t('Easy walk', 120, '2 min')],
  },
  {
    key: 'park-circuit', name: 'Park circuit', hook: 'A bench, a path and you', place: 'outside', focus: 'full', minutes: 30, activity: 'hiit', intensity: 'moderate', rounds: 3,
    moves: [t('Jog', 120, '2 min'), r('Bench step-ups', '12 each side'), r('Incline push-ups on the bench', '12 reps'), r('Walking lunges', '20 steps'), t('Sprint', 20), t('Walk it off', 60)],
  },
  {
    key: 'power-walk-45', name: 'Power walk', hook: 'Fresh air and a strong pace', place: 'outside', focus: 'cardio', minutes: 45, activity: 'walk', intensity: 'moderate', rounds: 1,
    moves: [t('Easy warm-up walk', 300, '5 min'), t('Power walk, arms pumping', 1800, '30 min'), t('Hill or stair repeats', 300, '5 min'), t('Cool-down walk', 300, '5 min')],
  },
  {
    key: 'outdoor-stretch', name: 'Outdoor stretch', hook: 'Unwind anywhere with a little space', place: 'outside', focus: 'mobility', minutes: 10, activity: 'yoga', intensity: 'easy', rounds: 1,
    moves: [t('Walk and arm circles', 120, '2 min'), t('Standing quad stretch', 60), t('Hamstring reach', 60), t('Calf stretch on a step', 60), t('Chest opener', 60), t('Deep breaths', 60)],
  },
] satisfies WorkoutIdea[]).map((w) => speaking(w, WORKOUT_TEXT, WORKOUTS_ES));

/**
 * The best ready-made workouts for a time, place and focus: the place counts
 * most, then the focus (a full body workout suits any focus a little), then
 * how close the time is. Gentle only (easy, no jumping) when `gentle`.
 */
export function pickWorkouts(input: { minutes: number; place: WorkoutPlace; focus: WorkoutFocus; gentle?: boolean }, count = 3): WorkoutIdea[] {
  const pool = input.gentle ? BUILT_IN_WORKOUTS.filter((w) => w.intensity === 'easy' || w.activity === 'walk') : BUILT_IN_WORKOUTS;
  const score = (w: WorkoutIdea) =>
    (w.place === input.place ? 30 : 0) + (w.focus === input.focus ? 20 : w.focus === 'full' ? 6 : 0) - Math.abs(w.minutes - input.minutes) / 2;
  return [...pool].sort((a, b) => score(b) - score(a)).slice(0, count);
}

/** One step of the player: a move in a round. */
export interface WorkoutStep {
  move: WorkoutMove;
  round: number;
  index: number;
}

/** Every move, round by round, in order. */
export function workoutSteps(idea: Pick<WorkoutIdea, 'rounds' | 'moves'>): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  for (let round = 1; round <= Math.max(1, idea.rounds); round++) for (const move of idea.moves) steps.push({ move, round, index: steps.length });
  return steps;
}

/** Minutes to log for a workout done: the time it really took, at least the app's minimum, at most half again the plan. */
export function minutesToLog(plannedMinutes: number, elapsedMs: number): number {
  const actual = Math.ceil(elapsedMs / 60_000);
  return Math.max(5, Math.min(Math.round(plannedMinutes * 1.5), actual));
}
