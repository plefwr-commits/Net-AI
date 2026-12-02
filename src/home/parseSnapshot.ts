// Turns the home_snapshot JSON into typed data. Timestamps are normalized to
// ISO "Z" form so the phone and the server compare them the same way.

import type { CoachTemplateKey, MomentSeenKind, ServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { MilestoneKey } from '@core/milestones.ts';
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
      flipsCollected: list(json.flips_collected).flatMap((f) =>
        typeof f.key === 'string' && Number.isInteger(f.option) ? [{ key: f.key, option: Number(f.option) }] : [],
      ),
    },
  };
}
