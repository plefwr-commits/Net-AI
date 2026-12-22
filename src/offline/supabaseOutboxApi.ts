// Saves outbox ops with Supabase. Every write is idempotent: meals, workouts and built-in flips are inserted
// with their phone-made id and duplicates are ignored, "shown" records ignore
// duplicates, edits set a value and deletes of a missing row do nothing.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { LibrarySwap } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { type OutboxApi, type OutboxOp, OutboxRejectedError } from './outbox.ts';

export function mealToRow(meal: MealRecord, userId: string) {
  return {
    id: meal.id,
    user_id: userId,
    food_name: meal.foodName,
    portion: meal.portion,
    servings: meal.servings,
    calories_per_serving: meal.caloriesPerServing,
    protein_g_per_serving: meal.proteinGPerServing,
    is_estimate: meal.isEstimate,
    source: meal.source,
    swap_id: meal.swapId,
    swap_option: meal.swapOption,
    logged_at: meal.loggedAt,
    timezone: meal.timezone,
    // Stage 43: only sent when there's something to send (see withoutNewColumns).
    ...(meal.plants ? { plants: [...meal.plants] } : {}),
    ...(meal.fiberGPerServing !== null && meal.fiberGPerServing !== undefined ? { fiber_g_per_serving: meal.fiberGPerServing } : {}),
  };
}

/** Columns a server from before Stage 43 doesn't have yet. */
const NEW_MEAL_COLUMNS = ['plants', 'fiber_g_per_serving'] as const;

/**
 * True when the server said it has no such column (PostgREST's PGRST204): the
 * database hasn't had Stage 43's update yet. The meal then saves without its
 * plants and fiber, which the phone keeps instead (meals/mealExtras.ts).
 */
export function isMissingColumn(result: WriteResult): boolean {
  return result.error?.code === 'PGRST204' || /could not find the '[a-z_]+' column/i.test(result.error?.message ?? '');
}

export function withoutNewColumns<T extends Record<string, unknown>>(row: T): T {
  const copy: Record<string, unknown> = { ...row };
  for (const column of NEW_MEAL_COLUMNS) delete copy[column];
  return copy as T;
}

export function workoutToRow(workout: WorkoutRecord, userId: string) {
  return {
    id: workout.id,
    user_id: userId,
    date: workout.date,
    activity: workout.activity,
    intensity: workout.intensity,
    duration_min: workout.minutes,
    burn_low: workout.burnLow,
    burn_high: workout.burnHigh,
    burn_logged: workout.burnLogged,
    logged_at: workout.loggedAt,
    note: workout.note ?? null,
    distance_km: workout.distanceKm ?? null,
  };
}

/** A built-in Craving Flip's row (Stage 12): the policy only lets the phone add its own, unchosen, built-in flips. */
export function librarySwapToRow(swap: LibrarySwap, userId: string) {
  return {
    id: swap.id,
    user_id: userId,
    craving: swap.craving,
    original: swap.original,
    options: swap.options,
    recipes: swap.recipes,
    origin: 'library' as const,
    library_key: swap.key ?? null,
  };
}

interface WriteResult {
  error: { message: string; code?: string } | null;
  status?: number;
}

/** 4xx data and constraint errors can never succeed; network, auth and 5xx can. */
export function isRetryable(result: WriteResult): boolean {
  const status = result.status ?? 0;
  if (status === 0 || status >= 500 || status === 401 || status === 408 || status === 429) return true;
  const code = result.error?.code ?? '';
  return !(code.startsWith('22') || code.startsWith('23') || code === '42501' || status === 400 || status === 409);
}

export function supabaseOutboxApi(
  client: () => SupabaseClient,
  userId: () => string | null,
  /** A meal the server saved without its plants and fiber: the phone keeps them. */
  onStripped?: (userId: string, meal: MealRecord) => Promise<void>,
): OutboxApi {
  return {
    async apply(op: OutboxOp) {
      const uid = userId();
      if (!uid) throw new Error('No user yet');
      const db = client();
      let result: WriteResult;
      switch (op.kind) {
        case 'meal_insert': {
          const row = mealToRow(op.meal, uid);
          result = await db.from('meals').upsert(row, { onConflict: 'id', ignoreDuplicates: true });
          if (result.error && isMissingColumn(result) && Object.keys(withoutNewColumns(row)).length < Object.keys(row).length) {
            result = await db.from('meals').upsert(withoutNewColumns(row), { onConflict: 'id', ignoreDuplicates: true });
            if (!result.error) await onStripped?.(uid, op.meal);
          }
          break;
        }
        case 'meal_update':
          result = await db.from('meals').update({ servings: op.servings }).eq('id', op.mealId);
          break;
        case 'meal_delete':
          result = await db.from('meals').delete().eq('id', op.mealId);
          break;
        case 'milestone_shown':
          result = await db
            .from('milestones')
            .upsert({ user_id: uid, milestone_key: op.key }, { onConflict: 'user_id,milestone_key', ignoreDuplicates: true });
          break;
        case 'moment_seen':
          result = await db
            .from('moments_seen')
            .upsert(
              { user_id: uid, kind: op.momentKind, period_key: op.periodKey },
              { onConflict: 'user_id,kind,period_key', ignoreDuplicates: true },
            );
          break;
        case 'coach_shown':
          result = await db
            .from('coach_shown')
            .upsert({ user_id: uid, date: op.date, template_key: op.templateKey }, { onConflict: 'user_id,date', ignoreDuplicates: true });
          break;
        case 'freeze_used':
          result = await db
            .from('streak_freezes')
            .upsert(
              { user_id: uid, week_start: op.weekStart, used_on: op.usedOn },
              { onConflict: 'user_id,week_start', ignoreDuplicates: true },
            );
          break;
        case 'workout_insert':
          result = await db.from('workouts').upsert(workoutToRow(op.workout, uid), { onConflict: 'id', ignoreDuplicates: true });
          break;
        case 'workout_delete':
          result = await db.from('workouts').delete().eq('id', op.workoutId);
          break;
        case 'swap_insert':
          result = await db.from('swaps').upsert(librarySwapToRow(op.swap, uid), { onConflict: 'id', ignoreDuplicates: true });
          break;
        case 'cookbook_put':
          result = await db
            .from('cookbook')
            .upsert(
              { user_id: uid, slug: op.entry.slug, recipe: op.entry.recipe, saved: op.entry.saved, updated_at: op.entry.at },
              { onConflict: 'user_id,slug' },
            );
          break;
        case 'cookbook_cook': {
          // The recipe's row first (a cook needs it; an existing one keeps its heart), then the cook.
          const recipe = await db
            .from('cookbook')
            .upsert({ user_id: uid, slug: op.cook.slug, recipe: op.cook.recipe, updated_at: op.cook.cookedAt }, { onConflict: 'user_id,slug', ignoreDuplicates: true });
          result = recipe.error
            ? recipe
            : await db
                .from('cookbook_cooks')
                .upsert({ id: op.cook.id, user_id: uid, slug: op.cook.slug, cooked_at: op.cook.cookedAt }, { onConflict: 'id', ignoreDuplicates: true });
          break;
        }
      }
      if (!result.error) return;
      if (isRetryable(result)) throw new Error(result.error.message);
      throw new OutboxRejectedError(result.error.message);
    },
  };
}
