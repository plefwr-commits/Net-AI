// Home's data: the last server snapshot, with every local change that the
// server hasn't reflected yet layered on top.
//
// Local changes come from the outbox: ops still waiting to save, and ops that
// saved after the snapshot was fetched. Applying an op is idempotent (insert if
// missing, set servings, remove), so re-applying one the snapshot already
// includes changes nothing. That is how a logged meal never flickers away
// between being confirmed and the next refresh.
//
// Days inside the recent-meals window are recomputed from meal rows; older
// days come from the server's aggregates.

import type { RecipeResult, SwapOption, SwapOriginal } from './aiSchemas.ts';
import { addDays, toAppDay } from './days.ts';
import type { HabitSnapshot } from './homeState.ts';
import { daysFromMeals, type MealRecord } from './meals.ts';
import type { MilestoneKey } from './milestones.ts';
import type { BodyProfile, DayTotals, LocalDate } from './types.ts';
import { type DistanceWorkout, type WorkoutDay, workoutDaysFrom, type WorkoutRecord } from './workouts.ts';

export type MomentSeenKind = 'protein_win' | 'weekly_recap' | 'underfueled_nudge' | 'checkin';

export const COACH_TEMPLATE_KEYS = [
  'protein_days',
  'best_protein_meal',
  'lunch_rhythm',
  'swaps',
  'streak',
  'protein_breakfast',
  'total_meals',
  'top_protein_food',
] as const;
export type CoachTemplateKey = (typeof COACH_TEMPLATE_KEYS)[number];

export interface ServerSnapshot {
  /** When the server built it (ISO). */
  serverTime: string;
  /** Meals logged at or after this instant are all in recentMeals. */
  recentFrom: string;
  /** Per-app-day totals over all history, in the timezone requested. */
  days: DayTotals[];
  recentMeals: MealRecord[];
  /** Chosen, logged swaps whose meal is older than recentFrom. */
  swapCountBefore: number;
  milestones: MilestoneKey[];
  momentsSeen: { kind: MomentSeenKind; periodKey: LocalDate }[];
  freezes: { weekStart: LocalDate; usedOn: LocalDate }[];
  coachShown: { date: LocalDate; templateKey: CoachTemplateKey }[];
  /** Workouts from the last 35 days (Stage 3). Missing in snapshots cached by older builds. */
  recentWorkouts?: WorkoutRecord[];
  /** Per-day workout totals over all history (Stage 10). Missing in older caches. */
  workoutDays?: WorkoutDay[];
  /** Every workout with a distance, over all history (Stage 13). Missing in older caches. */
  distanceWorkouts?: DistanceWorkout[];
  /** The built-in flips made: craving key and option (Stage 13). Missing in older caches. */
  flipsCollected?: { key: string; option: number }[];
}

/** recent_workouts covers app days from this many days before the server's today. */
export const RECENT_WORKOUT_DAYS = 35;

export type LocalOp =
  | { kind: 'meal_insert'; meal: MealRecord }
  | { kind: 'meal_update'; mealId: string; servings: number }
  | { kind: 'meal_delete'; mealId: string }
  | { kind: 'milestone_shown'; key: MilestoneKey }
  | { kind: 'moment_seen'; momentKind: MomentSeenKind; periodKey: LocalDate }
  | { kind: 'coach_shown'; date: LocalDate; templateKey: CoachTemplateKey }
  | { kind: 'freeze_used'; weekStart: LocalDate; usedOn: LocalDate }
  | { kind: 'workout_insert'; workout: WorkoutRecord }
  | { kind: 'workout_delete'; workoutId: string }
  /** Stage 12: a built-in Craving Flip, saved before a meal that links to it. Home ignores it. */
  | { kind: 'swap_insert'; swap: LibrarySwap };

/** A built-in flip as saved: the same shape as an AI flip's row, with its recipes cached. */
export interface LibrarySwap {
  id: string;
  craving: string;
  original: SwapOriginal;
  options: SwapOption[];
  recipes: Record<string, RecipeResult>;
  /** Stage 13: the built-in craving it flipped (missing on flips saved before Stage 13). */
  key?: string;
}

export interface MergedHome {
  meals: Map<string, MealRecord>;
  days: DayTotals[];
  swapCount: number;
  milestonesShown: Set<MilestoneKey>;
  momentsSeen: Map<MomentSeenKind, Set<LocalDate>>;
  freezeWeeks: Set<LocalDate>;
  coachShown: Map<LocalDate, CoachTemplateKey>;
  workouts: Map<string, WorkoutRecord>;
  /** All-time workout days: the server's older ones plus the recent rows (with pending changes). */
  workoutDays: WorkoutDay[];
  /** Stage 13: every workout with a distance, oldest first, with pending changes. */
  distanceWorkouts: DistanceWorkout[];
  /** Stage 13: built-in flips made, by craving key, with pending logs. */
  flipsCollected: Map<string, Set<number>>;
}

export function emptyServerSnapshot(nowIso: string): ServerSnapshot {
  return {
    serverTime: nowIso,
    recentFrom: nowIso,
    days: [],
    recentMeals: [],
    swapCountBefore: 0,
    milestones: [],
    momentsSeen: [],
    freezes: [],
    coachShown: [],
    recentWorkouts: [],
    workoutDays: [],
  };
}

export function mergeLocal(server: ServerSnapshot, ops: readonly LocalOp[], timeZone: string): MergedHome {
  const meals = new Map(server.recentMeals.map((m) => [m.id, m]));
  const milestonesShown = new Set(server.milestones);
  const momentsSeen = new Map<MomentSeenKind, Set<LocalDate>>();
  const seen = (kind: MomentSeenKind) => {
    let set = momentsSeen.get(kind);
    if (!set) {
      set = new Set();
      momentsSeen.set(kind, set);
    }
    return set;
  };
  for (const m of server.momentsSeen) seen(m.kind).add(m.periodKey);
  const freezeWeeks = new Set(server.freezes.map((f) => f.weekStart));
  const coachShown = new Map(server.coachShown.map((c) => [c.date, c.templateKey]));
  const workouts = new Map((server.recentWorkouts ?? []).map((w) => [w.id, w]));
  const deletedWorkouts = new Set<string>();
  const librarySwapKeys = new Map<string, string>();

  for (const op of ops) {
    switch (op.kind) {
      case 'meal_insert':
        if (!meals.has(op.meal.id)) meals.set(op.meal.id, op.meal);
        break;
      case 'meal_update': {
        const meal = meals.get(op.mealId);
        if (meal) meals.set(op.mealId, { ...meal, servings: op.servings });
        break;
      }
      case 'meal_delete':
        meals.delete(op.mealId);
        break;
      case 'milestone_shown':
        milestonesShown.add(op.key);
        break;
      case 'moment_seen':
        seen(op.momentKind).add(op.periodKey);
        break;
      case 'coach_shown':
        if (!coachShown.has(op.date)) coachShown.set(op.date, op.templateKey);
        break;
      case 'freeze_used':
        freezeWeeks.add(op.weekStart);
        break;
      case 'workout_insert':
        if (!workouts.has(op.workout.id)) workouts.set(op.workout.id, op.workout);
        break;
      case 'workout_delete':
        workouts.delete(op.workoutId);
        deletedWorkouts.add(op.workoutId);
        break;
      case 'swap_insert':
        if (op.swap.key) librarySwapKeys.set(op.swap.id, op.swap.key);
        break;
    }
  }

  // Days fully inside the recent window are rebuilt from rows; older days keep
  // the server's totals.
  const windowStart = addDays(toAppDay(server.recentFrom, timeZone).date, 1);
  const recentDays = daysFromMeals(
    [...meals.values()].filter((m) => toAppDay(m.loggedAt, timeZone).date >= windowStart),
    timeZone,
  );
  const olderDays = server.days.filter((d) => d.date < windowStart);
  const days = [...olderDays, ...recentDays];

  // Workout days inside recent_workouts' window are rebuilt from rows (so a log or
  // delete shows at once); older ones keep the server's totals.
  const workoutWindow = addDays(toAppDay(server.serverTime, timeZone).date, -RECENT_WORKOUT_DAYS);
  const workoutDays = [
    ...(server.workoutDays ?? []).filter((d) => d.date < workoutWindow),
    ...workoutDaysFrom([...workouts.values()].filter((w) => w.date >= workoutWindow)),
  ];

  const recentFromMs = Date.parse(server.recentFrom);
  let swapsInWindow = 0;
  for (const m of meals.values()) if (m.countsAsSwap && Date.parse(m.loggedAt) >= recentFromMs) swapsInWindow += 1;

  // Built-in flips made: the server's, plus flips logged here that it hasn't seen yet.
  const flipsCollected = new Map<string, Set<number>>();
  const collect = (key: string, option: number) => {
    const set = flipsCollected.get(key) ?? new Set<number>();
    set.add(option);
    flipsCollected.set(key, set);
  };
  for (const f of server.flipsCollected ?? []) collect(f.key, f.option);
  for (const m of meals.values()) {
    const key = m.swapId ? librarySwapKeys.get(m.swapId) : undefined;
    if (key && m.swapOption !== null) collect(key, m.swapOption);
  }

  // Workouts with a distance: all of the server's, with recent logs and deletes applied.
  const distance = new Map<string, DistanceWorkout>();
  for (const d of server.distanceWorkouts ?? []) if (!deletedWorkouts.has(d.id)) distance.set(d.id, d);
  for (const w of workouts.values()) {
    if (w.distanceKm) distance.set(w.id, { id: w.id, date: w.date, activity: w.activity, minutes: w.minutes, distanceKm: w.distanceKm });
  }
  const distanceWorkouts = [...distance.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return {
    meals,
    days,
    swapCount: server.swapCountBefore + swapsInWindow,
    milestonesShown,
    momentsSeen,
    freezeWeeks,
    coachShown,
    workouts,
    workoutDays,
    distanceWorkouts,
    flipsCollected,
  };
}

/** The HabitSnapshot computeHomeState needs, from merged data. */
export function toHabitSnapshot(profile: BodyProfile, merged: MergedHome, signupDay: LocalDate | null = null): HabitSnapshot {
  return {
    profile,
    checkinDays: [...(merged.momentsSeen.get('checkin') ?? [])],
    signupDay,
    days: merged.days,
    swapCount: merged.swapCount,
    milestonesShown: [...merged.milestonesShown],
    proteinWinDays: [...(merged.momentsSeen.get('protein_win') ?? [])],
    recapWeeks: [...(merged.momentsSeen.get('weekly_recap') ?? [])],
    nudgeDays: [...(merged.momentsSeen.get('underfueled_nudge') ?? [])],
    workouts: [...merged.workouts.values()],
  };
}
