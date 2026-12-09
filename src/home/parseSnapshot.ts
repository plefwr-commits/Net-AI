// Turns the home_snapshot JSON into typed data. Timestamps are normalized to
// ISO "Z" form so the phone and the server compare them the same way.

import type { CoachTemplateKey, CookbookRecipe, MomentSeenKind, ServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { MilestoneKey } from '@core/milestones.ts';
import { cleanPlantKeys } from '@core/plants.ts';
import { parseRecipeSource } from '@core/recipeLink.ts';
import type { DayTotals, MealSource } from '@core/types.ts';
import { isIntensity, isWorkoutActivity, type WorkoutRecord } from '@core/workouts.ts';

import type { ProfileRow } from '@/profile/profile.ts';

type Json = Record<string, unknown>;

const iso = (value: unknown): string => new Date(String(value)).toISOString();
const num = (value: unknown): number => Number(value ?? 0);
/** A positive distance in km, or null. */
const km = (value: unknown): number | null => {
  const n = Number(value);
  return value !== null && value !== undefined && Number.isFinite(n) && n > 0 ? n : null;
};

export interface ParsedSnapshot {
  server: ServerSnapshot;
  profileRow: ProfileRow | null;
}

export function parseMeal(row: Json): MealRecord {
  return {
    id: String(row.id),
    foodName: String(row.food_name),
    portion: String(row.portion),
    servings: num(row.servings),
    caloriesPerServing: num(row.calories_per_serving),
    proteinGPerServing: num(row.protein_g_per_serving),
    proteinGAtLog: num(row.protein_g_at_log),
    isEstimate: row.is_estimate === true,
    source: row.source as MealSource,
    swapId: (row.swap_id as string | null) ?? null,
    swapOption: row.swap_option === null || row.swap_option === undefined ? null : num(row.swap_option),
    countsAsSwap: row.counts_as_swap === true,
    loggedAt: iso(row.logged_at),
    timezone: String(row.timezone),
    // Stage 43: missing on a server from before it, which is fine.
    plants: Array.isArray(row.plants) ? cleanPlantKeys(row.plants) : null,
    fiberGPerServing: row.fiber_g_per_serving === null || row.fiber_g_per_serving === undefined ? null : num(row.fiber_g_per_serving),
  };
}

export function parseWorkout(row: Json): WorkoutRecord {
  return {
    id: String(row.id),
    date: String(row.date),
    activity: isWorkoutActivity(row.activity) ? row.activity : 'other',
    intensity: isIntensity(row.intensity) ? row.intensity : 'moderate',
    minutes: num(row.duration_min),
    burnLow: num(row.burn_low),
    burnHigh: num(row.burn_high),
    burnLogged: num(row.burn_logged),
    loggedAt: iso(row.logged_at),
    note: typeof row.note === 'string' && row.note.trim() !== '' ? row.note : null,
    distanceKm: km(row.distance_km),
  };
}

function parseDay(row: Json): DayTotals {
  return {
    date: String(row.date),
    mealCount: num(row.meal_count),
    calories: num(row.calories),
    proteinG: num(row.protein_g),
    rewardProteinG: num(row.reward_protein_g),
    swapsMade: num(row.swaps_made),
    firstLogMinutes: row.first_log_minutes === null || row.first_log_minutes === undefined ? null : num(row.first_log_minutes),
  };
}

const list = (value: unknown): Json[] => (Array.isArray(value) ? (value as Json[]) : []);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

/** Stage 17: a cookbook recipe as stored, or null when it isn't one. */
export function parseCookbookRecipe(value: unknown): CookbookRecipe | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as Json;
  const steps = strings(r.steps);
  if (typeof r.name !== 'string' || steps.length === 0) return null;
  // Only grabbed recipes (Stage 38) carry these; older ones stay as they were saved.
  const servings = typeof r.servings === 'number' && r.servings >= 1 && r.servings <= 16 ? Math.round(r.servings) : null;
  const source = parseRecipeSource(r.source);
  return {
    name: r.name,
    emoji: typeof r.emoji === 'string' ? r.emoji : null,
    proteinG: num(r.proteinG),
    calories: num(r.calories),
    minutes: r.minutes === null || r.minutes === undefined ? null : num(r.minutes),
    ingredients: strings(r.ingredients),
    steps,
    ...(servings ? { servings } : {}),
    ...(source ? { source } : {}),
  };
}

export function parseSnapshot(json: Json): ParsedSnapshot {
  return {
    profileRow: (json.profile as ProfileRow | null) ?? null,
    server: {
      serverTime: iso(json.server_time),
      recentFrom: iso(json.recent_from),
      days: list(json.days).map(parseDay),
      recentMeals: list(json.recent_meals).map(parseMeal),
      swapCountBefore: num(json.swap_count_before),
      milestones: list(json.milestones).map((k) => String(k) as MilestoneKey),
      momentsSeen: list(json.moments_seen).map((m) => ({ kind: m.kind as MomentSeenKind, periodKey: String(m.period_key) })),
      freezes: list(json.freezes).map((f) => ({ weekStart: String(f.week_start), usedOn: String(f.used_on) })),
      coachShown: list(json.coach_shown).map((c) => ({ date: String(c.date), templateKey: c.template_key as CoachTemplateKey })),
      recentWorkouts: list(json.recent_workouts).map(parseWorkout),
      workoutDays: list(json.workout_days).map((d) => ({ date: String(d.date), count: num(d.count), minutes: num(d.minutes), longest: num(d.longest) })),
      distanceWorkouts: list(json.distance_workouts).flatMap((d) => {
        const distanceKm = km(d.distance_km);
        if (distanceKm === null) return [];
        return [{ id: String(d.id), date: String(d.date), activity: isWorkoutActivity(d.activity) ? d.activity : 'other', minutes: num(d.minutes), distanceKm }];
      }),
      cookbook: list(json.cookbook).flatMap((c) => {
        const recipe = parseCookbookRecipe(c.recipe);
        return recipe && typeof c.slug === 'string' ? [{ slug: c.slug, recipe, saved: c.saved === true, updatedAt: iso(c.updated_at) }] : [];
      }),
      cookbookCooks: list(json.cookbook_cooks).flatMap((k) =>
        typeof k.id === 'string' && typeof k.slug === 'string' ? [{ id: k.id, slug: k.slug, cookedAt: iso(k.cooked_at) }] : [],
      ),
      flipsCollected: list(json.flips_collected).flatMap((f) =>
        typeof f.key === 'string' && Number.isInteger(f.option) ? [{ key: f.key, option: Number(f.option) }] : [],
      ),
    },
  };
}
