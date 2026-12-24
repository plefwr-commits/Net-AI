// The daily recap (Stage 19): a day scored out of 100, a tier, highlights and
// one boost for tomorrow. Points only ever come from doing things: protein,
// logging, eating enough, moving and different plants. Eating less never scores more
// (fuel points stop at the safe floor and nothing counts calories under a max).

import { mealProtein, type MealRecord } from './meals.ts';
import { mealPlants } from './plants.ts';
import type { LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

export type ScorePart = 'protein' | 'logging' | 'fuel' | 'move' | 'plants';
export const SCORE_MAX: Record<ScorePart, number> = { protein: 40, logging: 20, fuel: 15, move: 15, plants: 10 };
export const SCORE_PARTS: readonly ScorePart[] = ['protein', 'logging', 'fuel', 'move', 'plants'];

export type DayTier = 'fresh' | 'warm' | 'solid' | 'strong' | 'fire' | 'legendary';
/** The lowest score for each tier, highest first. */
export const TIER_FLOORS: readonly [DayTier, number][] = [
  ['legendary', 90],
  ['fire', 75],
  ['strong', 60],
  ['solid', 40],
  ['warm', 1],
  ['fresh', 0],
];

export function tierFor(score: number): DayTier {
  return TIER_FLOORS.find(([, floor]) => score >= floor)?.[0] ?? 'fresh';
}

/** Different plants in a day that earn every plant point. */
export const FULL_PLANTS = 5;
/** Minutes of Power Up that earn every move point. */
export const FULL_MOVE_MINUTES = 28;

export interface DayScoreInput {
  date: LocalDate;
  /** That day's meals. */
  meals: readonly MealRecord[];
  /** That day's workouts. */
  workouts: readonly Pick<WorkoutRecord, 'date' | 'minutes'>[];
  proteinTargetG: number;
  /** The safe calorie floor: eating at least this much earns every fuel point. */
  floorKcal: number;
}

export interface DayScore {
  date: LocalDate;
  score: number;
  tier: DayTier;
  parts: Record<ScorePart, number>;
  proteinG: number;
  proteinTargetG: number;
  mealCount: number;
  workoutMinutes: number;
  /** Different plants eaten that day. */
  plants: number;
  swaps: number;
  /** The meal with the most protein. */
  bestMeal: { name: string; proteinG: number } | null;
  /** Where tomorrow's easiest points are (null on a perfect day). */
  boost: { part: ScorePart; points: number } | null;
}

function loggingPoints(meals: number): number {
  return meals >= 3 ? 20 : meals === 2 ? 14 : meals === 1 ? 8 : 0;
}

export function scoreDay(input: DayScoreInput): DayScore {
  const proteinG = Math.round(input.meals.reduce((n, m) => n + mealProtein(m), 0));
  const calories = input.meals.reduce((n, m) => n + m.caloriesPerServing * m.servings, 0);
  const target = Math.max(1, Math.round(input.proteinTargetG));
  const workoutMinutes = input.workouts.filter((w) => w.date === input.date).reduce((n, w) => n + w.minutes, 0);
  const plants = new Set(input.meals.flatMap((m) => mealPlants({ plants: m.plants ?? null, foodName: m.foodName }))).size;

  const parts: Record<ScorePart, number> = {
    protein: Math.round(SCORE_MAX.protein * Math.min(1, proteinG / target)),
    logging: loggingPoints(input.meals.length),
    fuel: input.meals.length === 0 ? 0 : Math.round(SCORE_MAX.fuel * Math.min(1, calories / Math.max(1, input.floorKcal))),
    move: workoutMinutes <= 0 ? 0 : Math.min(SCORE_MAX.move, Math.round(SCORE_MAX.move * Math.min(1, 0.5 + workoutMinutes / (2 * FULL_MOVE_MINUTES)))),
    plants: Math.round(SCORE_MAX.plants * Math.min(1, plants / FULL_PLANTS)),
  };
  const score = Math.min(100, SCORE_PARTS.reduce((n, p) => n + parts[p], 0));

  const best = [...input.meals].sort((a, b) => mealProtein(b) - mealProtein(a))[0];
  const missing = SCORE_PARTS.map((part) => ({ part, points: SCORE_MAX[part] - parts[part] })).filter((m) => m.points > 0);
  missing.sort((a, b) => b.points - a.points);

  return {
    date: input.date,
    score,
    tier: tierFor(score),
    parts,
    proteinG,
    proteinTargetG: target,
    mealCount: input.meals.length,
    workoutMinutes,
    plants,
    swaps: input.meals.filter((m) => m.countsAsSwap).length,
    bestMeal: best ? { name: best.foodName, proteinG: Math.round(mealProtein(best)) } : null,
    boost: missing[0] ?? null,
  };
}

/** The best score before `date` (from days with at least one meal), for "New best day!". */
export function bestScoreBefore(scores: readonly Pick<DayScore, 'date' | 'score' | 'mealCount'>[], date: LocalDate): number {
  return scores.filter((s) => s.date < date && s.mealCount > 0).reduce((best, s) => Math.max(best, s.score), 0);
}
