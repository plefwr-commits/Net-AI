// Stage 11: the Health hub. Advanced measurements, worked out simply from the
// body profile and the logs Home already has (no request, no new sensors). Each
// one is a number, how it's doing, and what it means for this person. Nothing
// here rewards eating less: the weight card is neutral information (and hidden
// while pregnant or breastfeeding), and the habit measurements only count
// showing up, protein and moving.

import { activityFactor } from './activity.ts';
import { addDays, toAppDay } from './days.ts';
import { ageOn } from './eligibility.ts';
import { mealProtein, type MealRecord } from './meals.ts';
import { mifflinStJeorBmr, PROTEIN_G_PER_KG } from './nutrition.ts';
import type { Focus } from './personal.ts';
import type { BodyProfile, DayTotals, LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

export const HEALTH_KEYS = ['energy', 'protein', 'active', 'perMeal', 'rhythm', 'weight', 'water'] as const;
export type HealthKey = (typeof HEALTH_KEYS)[number];

/** How a measurement is doing. "info" has no better or worse (energy, the weight range). */
export type HealthStatus = 'great' | 'good' | 'building' | 'none' | 'info';

/** WHO: 150 minutes of moderate activity a week for adults; vigorous minutes count double. */
export const ACTIVE_MINUTES_WEEK = 150;
/** The protein per meal muscles use best (about 25 to 30 g). */
export const MEAL_PROTEIN_G = 25;
/** BMI 18.5 to 24.9 is the range used for a healthy weight for a height. */
export const HEALTHY_BMI = { min: 18.5, max: 24.9 } as const;
/** A common starting point: about 35 ml of water per kg, plus about 500 ml per hour of exercise. */
export const WATER_ML_PER_KG = 35;
export const WATER_ML_PER_WORKOUT_MINUTE = 500 / 60;

/** The extra water for a day's workout minutes, to the nearest 50 ml. */
export function waterWorkoutMl(workoutMinutes: number): number {
  return Math.round((workoutMinutes * WATER_ML_PER_WORKOUT_MINUTE) / 50) * 50;
}

/** A day's water starting point: from weight, plus the day's workouts (Stage 46 shares it with the GLP-1 shield). */
export function waterTargetMl(weightKg: number, workoutMinutes: number): number {
  return Math.round((weightKg * WATER_ML_PER_KG) / 50) * 50 + waterWorkoutMl(workoutMinutes);
}
/** After 65, at least 1.2 g of protein per kg helps keep muscle. */
export const OLDER_AGE = 65;
const LOOKBACK_DAYS = 14;
const ENOUGH_DAYS = 3;

const round10 = (n: number) => Math.round(n / 10) * 10;
const tenth = (n: number) => Math.round(n * 10) / 10;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface HealthInput {
  profile: BodyProfile;
  today: LocalDate;
  /** All-time meal day totals. */
  days: readonly DayTotals[];
  /** Recent meal rows (with times). */
  meals: readonly MealRecord[];
  /** Recent workout rows. */
  workouts: readonly WorkoutRecord[];
  timeZone: string;
}

export interface Health {
  energy: { restKcal: number; dayKcal: number; status: 'info' };
  protein: { targetPerKg: number; averagePerKg: number | null; daysCounted: number; older: boolean; status: HealthStatus };
  active: { minutes: number; goal: number; progress: number; hardMinutes: number; status: HealthStatus };
  perMeal: { hits: number; meals: number; averageG: number | null; status: HealthStatus };
  rhythm: { firstMinutes: number; lastMinutes: number; windowHours: number; days: number } | null;
  /** Hidden (null) while pregnant or breastfeeding. */
  weight: { bmi: number; minKg: number; maxKg: number; inside: boolean; status: 'info' } | null;
  water: { ml: number; workoutMl: number; status: 'info' };
}

/**
 * Active minutes in the last 7 days; hard sessions count double. The list and
 * both scores read this one, so they always agree.
 */
export function activeMinutes(workouts: readonly WorkoutRecord[], today: LocalDate): { minutes: number; hardMinutes: number } {
  const from = addDays(today, -6);
  const recent = workouts.filter((w) => w.date >= from && w.date <= today);
  const hardMinutes = recent.filter((w) => w.intensity === 'hard').reduce((n, w) => n + w.minutes, 0);
  return { minutes: recent.reduce((n, w) => n + w.minutes, 0) + hardMinutes, hardMinutes };
}

export function computeHealth(input: HealthInput): Health {
  const { profile, today } = input;
  const age = ageOn(profile.birthDate, today);
  const bmr = mifflinStJeorBmr({ sex: profile.sex, weightKg: profile.weightKg, heightCm: profile.heightCm, ageYears: age });

  // Protein per kg, on days logged in the last 7.
  const weekAgo = addDays(today, -6);
  const recentDays = input.days.filter((d) => d.date >= weekAgo && d.date <= today && d.mealCount > 0);
  const targetPerKg = PROTEIN_G_PER_KG[profile.goal];
  const averagePerKg = recentDays.length > 0 ? tenth(recentDays.reduce((n, d) => n + d.proteinG, 0) / recentDays.length / profile.weightKg) : null;
  const proteinStatus: HealthStatus =
    averagePerKg === null ? 'none' : averagePerKg >= targetPerKg * 0.9 ? 'great' : averagePerKg >= targetPerKg * 0.6 ? 'good' : 'building';

  const { minutes, hardMinutes } = activeMinutes(input.workouts, today);
  const activeProgress = Math.min(1, minutes / ACTIVE_MINUTES_WEEK);
  const activeStatus: HealthStatus = minutes === 0 ? 'none' : minutes >= ACTIVE_MINUTES_WEEK ? 'great' : activeProgress >= 0.5 ? 'good' : 'building';

  // Protein per meal, over the last 14 days.
  const from = addDays(today, -(LOOKBACK_DAYS - 1));
  const recentMeals = input.meals.filter((m) => {
    const d = toAppDay(m.loggedAt, input.timeZone).date;
    return d >= from && d <= today;
  });
  const hits = recentMeals.filter((m) => mealProtein(m) >= MEAL_PROTEIN_G).length;
  const perMealStatus: HealthStatus =
    recentMeals.length < ENOUGH_DAYS ? 'none' : hits / recentMeals.length >= 0.6 ? 'great' : hits / recentMeals.length >= 0.3 ? 'good' : 'building';

  // Eating rhythm: the usual first and last meal, from days with 2+ meals.
  const byDay = new Map<LocalDate, number[]>();
  for (const m of recentMeals) {
    const at = toAppDay(m.loggedAt, input.timeZone);
    byDay.set(at.date, [...(byDay.get(at.date) ?? []), at.minutes]);
  }
  const fullDays = [...byDay.values()].filter((list) => list.length >= 2);
  const rhythm =
    fullDays.length >= ENOUGH_DAYS
      ? (() => {
          const first = Math.round(median(fullDays.map((l) => Math.min(...l))));
          const last = Math.round(median(fullDays.map((l) => Math.max(...l))));
          return { firstMinutes: first, lastMinutes: last, windowHours: tenth((last - first) / 60), days: fullDays.length };
        })()
      : null;

  // Weight range for the height (neutral; hidden while pregnant or breastfeeding).
  const m2 = (profile.heightCm / 100) ** 2;
  const bmi = tenth(profile.weightKg / m2);
  const weight = profile.pregnantOrBreastfeeding
    ? null
    : {
        bmi,
        minKg: tenth(HEALTHY_BMI.min * m2),
        maxKg: tenth(HEALTHY_BMI.max * m2),
        inside: bmi >= HEALTHY_BMI.min && bmi <= HEALTHY_BMI.max,
        status: 'info' as const,
      };

  // Water: a starting point from weight, plus today's workouts.
  const todayWorkoutMinutes = input.workouts.filter((w) => w.date === today).reduce((n, w) => n + w.minutes, 0);
  const workoutMl = waterWorkoutMl(todayWorkoutMinutes);

  return {
    energy: { restKcal: round10(bmr), dayKcal: round10(bmr * activityFactor(profile)), status: 'info' },
    protein: { targetPerKg, averagePerKg, daysCounted: recentDays.length, older: age >= OLDER_AGE, status: proteinStatus },
    active: { minutes, goal: ACTIVE_MINUTES_WEEK, progress: activeProgress, hardMinutes, status: activeStatus },
    perMeal: {
      hits,
      meals: recentMeals.length,
      averageG: recentMeals.length > 0 ? Math.round(recentMeals.reduce((n, m) => n + mealProtein(m), 0) / recentMeals.length) : null,
      status: perMealStatus,
    },
    rhythm,
    weight,
    water: { ml: waterTargetMl(profile.weightKg, todayWorkoutMinutes), workoutMl, status: 'info' },
  };
}

/** What each focus puts first in the hub. */
const ORDER: Record<Focus | 'none', readonly HealthKey[]> = {
  strength: ['protein', 'perMeal', 'active', 'energy', 'weight', 'rhythm', 'water'],
  energy: ['rhythm', 'energy', 'water', 'protein', 'active', 'perMeal', 'weight'],
  health: ['active', 'weight', 'protein', 'energy', 'rhythm', 'perMeal', 'water'],
  confidence: ['protein', 'active', 'rhythm', 'water', 'energy', 'perMeal', 'weight'],
  performance: ['energy', 'protein', 'active', 'water', 'perMeal', 'rhythm', 'weight'],
  none: ['protein', 'active', 'energy', 'perMeal', 'rhythm', 'water', 'weight'],
};

/** The cards in order for this person, leaving out any they don't get. */
export function healthOrder(health: Health, focus: Focus | null): HealthKey[] {
  return ORDER[focus ?? 'none'].filter((k) => (k === 'weight' ? health.weight !== null : true));
}

// ---------------------------------------------------------------- the score

/** Four habits, each 0 to 1: showing up, protein, moving, protein spread. None counts eating less. */
export const SCORE_PARTS = ['showingUp', 'protein', 'moving', 'spread'] as const;
export type ScorePart = (typeof SCORE_PARTS)[number];

export type ScoreLabel = 'building' | 'onTheWay' | 'strong' | 'thriving';

export function scoreLabel(score: number): ScoreLabel {
  return score >= 85 ? 'thriving' : score >= 65 ? 'strong' : score >= 35 ? 'onTheWay' : 'building';
}

export interface HealthScore {
  /** 0 to 100. */
  score: number;
  parts: Record<ScorePart, number>;
  label: ScoreLabel;
  /** The habit with the most room to grow (ties go to what matters most to them). */
  quickestWin: ScorePart;
}

/** When two habits have as much room to grow, what matters most to them goes first. */
export const TIE_ORDER: Record<Focus | 'none', readonly ScorePart[]> = {
  strength: ['protein', 'spread', 'moving', 'showingUp'],
  energy: ['showingUp', 'spread', 'protein', 'moving'],
  health: ['moving', 'showingUp', 'protein', 'spread'],
  confidence: ['showingUp', 'moving', 'protein', 'spread'],
  performance: ['protein', 'moving', 'spread', 'showingUp'],
  none: ['showingUp', 'protein', 'moving', 'spread'],
};

export function healthScore(input: HealthInput & { focus: Focus | null }): HealthScore {
  const { today } = input;
  const weekAgo = addDays(today, -6);
  const logged = input.days.filter((d) => d.date >= weekAgo && d.date <= today && d.mealCount > 0);
  const health = computeHealth(input);
  const parts: Record<ScorePart, number> = {
    showingUp: logged.length / 7,
    protein: health.protein.averagePerKg === null ? 0 : Math.min(1, health.protein.averagePerKg / health.protein.targetPerKg),
    moving: health.active.progress,
    spread: health.perMeal.meals >= ENOUGH_DAYS ? health.perMeal.hits / health.perMeal.meals : 0,
  };
  const score = Math.round((100 * SCORE_PARTS.reduce((n, k) => n + parts[k], 0)) / SCORE_PARTS.length);
  const order = TIE_ORDER[input.focus ?? 'none'];
  const quickestWin = [...order].sort((a, b) => parts[a] - parts[b] || order.indexOf(a) - order.indexOf(b))[0];
  return { score, parts, label: scoreLabel(score), quickestWin };
}
