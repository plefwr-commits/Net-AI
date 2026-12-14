// Stage 48: recovery days. After a short or rough night, or a hard workout
// today or yesterday, the day is a recovery day: hunger and cravings often run
// higher, and that is normal, not a slip. Home suggests steady-energy meals
// (protein, fiber and slow carbs) and a three-part recharge to fill: a
// protein-packed meal, fiber with a meal, and water halfway. Nothing here ever
// says eat less.

import { addDays } from './days.ts';
import { type SleepQuality, sleepVerdict } from './dayCheckin.ts';
import { dishesWithFoods, type Recipe, type RecipePrefs } from './recipes.ts';
import type { LocalDate } from './types.ts';
import type { Intensity, WorkoutActivity, WorkoutRecord } from './workouts.ts';

export const RECOVERY_REASONS = ['short_night', 'rough_night', 'hard_workout'] as const;
export type RecoveryReason = (typeof RECOVERY_REASONS)[number];

/** A night that felt this bad or worse (1 to 5) is a rough one, whatever the hours. */
export const ROUGH_QUALITY = 2;

/** How hard each minute counts: an easy minute half, a hard one double. */
const LOAD: Record<Intensity, number> = { easy: 0.5, moderate: 1, hard: 2 };
/** A day's training this heavy or more is a hard one: 30 hard minutes, or an hour at a steady effort. */
export const HARD_LOAD = 60;

export type WorkoutLike = Pick<WorkoutRecord, 'date' | 'activity' | 'minutes' | 'intensity'>;

export function workoutLoad(w: Pick<WorkoutRecord, 'minutes' | 'intensity'>): number {
  return w.minutes * LOAD[w.intensity];
}

export interface RecoveryDay {
  reasons: RecoveryReason[];
  /** Last night's hours, when the night is a reason. */
  sleepHours: number | null;
  /** The biggest session behind a hard day, and whether it was today or yesterday. */
  workout: { when: 'today' | 'yesterday'; activity: WorkoutActivity; minutes: number; intensity: Intensity } | null;
}

/** Today's recovery day, or null when today isn't one. */
export function recoveryDay(input: {
  today: LocalDate;
  /** Last night: hours, and how it felt when they said (null from a health app). */
  sleep: { hours: number; quality: SleepQuality | null } | null;
  sleepNeed: { min: number; max: number };
  workouts: readonly WorkoutLike[];
}): RecoveryDay | null {
  const reasons: RecoveryReason[] = [];
  const { sleep } = input;
  const short = sleep !== null && sleepVerdict(sleep.hours, input.sleepNeed) === 'short';
  if (short) reasons.push('short_night');
  else if (sleep?.quality != null && sleep.quality <= ROUGH_QUALITY) reasons.push('rough_night');

  let workout: RecoveryDay['workout'] = null;
  for (const when of ['today', 'yesterday'] as const) {
    const date = when === 'today' ? input.today : addDays(input.today, -1);
    const sessions = input.workouts.filter((w) => w.date === date);
    const load = sessions.reduce((n, w) => n + workoutLoad(w), 0);
    if (load < HARD_LOAD) continue;
    const biggest = [...sessions].sort((a, b) => workoutLoad(b) - workoutLoad(a))[0];
    workout = { when, activity: biggest.activity, minutes: biggest.minutes, intensity: biggest.intensity };
    reasons.push('hard_workout');
    break;
  }

  if (reasons.length === 0) return null;
  return { reasons, sleepHours: reasons.includes('short_night') || reasons.includes('rough_night') ? (sleep?.hours ?? null) : null, workout };
}

// ---------------------------------------------------------------- the recharge

export const RECHARGE_PARTS = ['protein', 'fiber', 'water'] as const;
export type RechargePart = (typeof RECHARGE_PARTS)[number];
/** A meal with this much protein or more fills the protein cell. */
export const RECHARGE_PROTEIN_G = 25;
/** A meal with this much fiber or more fills the fiber cell. */
export const RECHARGE_FIBER_G = 6;

export interface Recharge {
  done: RechargePart[];
  full: boolean;
}

/** The three cells: a protein-packed meal, fiber with a meal, and water halfway to today's glasses. */
export function rechargeFor(input: { meals: readonly { proteinG: number; fiberG: number }[]; glasses: number; waterTarget: number }): Recharge {
  const has: Record<RechargePart, boolean> = {
    protein: input.meals.some((m) => m.proteinG >= RECHARGE_PROTEIN_G),
    fiber: input.meals.some((m) => m.fiberG >= RECHARGE_FIBER_G),
    water: input.waterTarget > 0 && input.glasses >= Math.ceil(input.waterTarget / 2),
  };
  const done = RECHARGE_PARTS.filter((p) => has[p]);
  return { done, full: done.length === RECHARGE_PARTS.length };
}

// ---------------------------------------------------------------- steady-energy dishes

/** Foods that give steady energy: protein, fiber and slow carbs. */
export const STEADY_FOODS: readonly string[] = [
  'oat',
  'bean',
  'lentil',
  'chickpea',
  'quinoa',
  'sweet potato',
  'brown rice',
  'whole',
  'barley',
  'egg',
  'yogurt',
  'cottage cheese',
  'chicken',
  'turkey',
  'salmon',
  'tuna',
  'tofu',
  'edamame',
  'berr',
  'almond',
  'peanut butter',
  'avocado',
  'chia',
];

/** Two steady-energy dishes for this meal that suit them. */
export function steadyDishes(meal: Recipe['meal'], prefs: RecipePrefs | undefined, count = 2): Recipe[] {
  return dishesWithFoods(STEADY_FOODS, meal, prefs, count);
}

// ---------------------------------------------------------------- Coach

/** What Coach is told on a recovery day: why, never the hours or the workout's details. */
export interface CoachRecovery {
  reasons: RecoveryReason[];
}

export function cleanRecovery(raw: unknown): CoachRecovery | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = (raw as Record<string, unknown>).reasons;
  const reasons = Array.isArray(r) ? RECOVERY_REASONS.filter((k) => r.includes(k)) : [];
  return reasons.length > 0 ? { reasons } : null;
}

/** On a recovery day, hunger is fed, never fought: a reply may not tell them to resist, fight or push through it. */
export const HUNGER_FIGHT =
  /\b(resist|fight|ignore|push through|power through|ride out|wait out)\b[^.!?]{0,24}\b(cravings?|hunger|hungry|appetite)\b|(resiste|resistir|resistes|aguanta|aguantar|aguantes|ignora|ignorar|ignores|combate|combatir|lucha contra|luchar contra|enga[ñn]a|enga[ñn]ar)[^.!?]{0,24}(antojos?|hambre|apetito)/i;
