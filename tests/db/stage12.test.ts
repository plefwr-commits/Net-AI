// Stage 12 database changes: a described Power Up keeps its words, and the
// phone saves Craving Flip's built-in flips itself.

import type { PGlite } from '@electric-sql/pglite';

import { CRAVINGS } from '@core/flips.ts';

import { parseSnapshot } from '@/home/parseSnapshot.ts';
import { librarySwapToRow, mealToRow, workoutToRow } from '@/offline/supabaseOutboxApi.ts';

import { as, freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function userWithProfile(): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  await as(db, 'authenticated', id, (tx) =>
    tx.query(
      `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg)
       values ($1, 'lose', 'female', '1990-05-05', 165, 70)`,
      [id],
    ),
  );
  return id;
}

const today = () => new Date(Date.now() - 2 * 3600_000).toISOString().slice(0, 10);

function workoutRow(userId: string, note: string | null) {
  return workoutToRow(
    {
      id: newMealId(),
      date: today(),
      activity: 'run',
      intensity: 'hard',
      minutes: 28,
      burnLow: 250,
      burnHigh: 370,
      burnLogged: 310,
      loggedAt: new Date().toISOString(),
      note,
    },
    userId,
  );
}

async function insert(asUser: string, table: string, row: Record<string, unknown>) {
  const cols = Object.keys(row);
  const marks = cols.map((_, i) => '$' + String(i + 1)).join(', ');
  return as(db, 'authenticated', asUser, (tx) => tx.query('insert into public.' + table + ' (' + cols.join(', ') + ') values (' + marks + ')', Object.values(row)));
}

describe('workouts: a Power Up in your own words', () => {
  it('keeps the words, and Home gets them back', async () => {
    const me = await userWithProfile();
    await insert(me, 'workouts', workoutRow(me, 'Ran 5k in 28 min'));
    const { rows } = await as(db, 'authenticated', me, (tx) => tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`));
    expect(parseSnapshot(rows[0].s).server.recentWorkouts).toEqual([expect.objectContaining({ note: 'Ran 5k in 28 min', minutes: 28 })]);
  });

  it('keeps notes to 140 characters', async () => {
    const me = await userWithProfile();
    await expect(insert(me, 'workouts', workoutRow(me, 'x'.repeat(141)))).rejects.toThrow(/note_check/);
  });
});

describe('swaps: built-in flips saved by the phone', () => {
  const flip = (userId: string, over: Record<string, unknown> = {}) => ({
    id: newMealId(),
    user_id: userId,
    craving: 'pizza',
    original: JSON.stringify({ name: 'Pepperoni pizza', portion: '2 slices', calories: 600, protein_g: 24 }),
    options: JSON.stringify([1, 2, 3].map((i) => ({ name: 'Flip ' + String(i), gain_line: '+20g protein', portion: '1', calories: 400, protein_g: 40 }))),
    origin: 'library',
    ...over,
  });

  it('a user saves their own library flip, and logging a card counts it as a swap', async () => {
    const me = await userWithProfile();
    const row = flip(me);
    await insert(me, 'swaps', row);
    const mealId = newMealId();
    await insert(me, 'meals', {
      id: mealId,
      user_id: me,
      food_name: 'Flip 1',
      portion: '1',
      servings: 1,
      calories_per_serving: 400,
      protein_g_per_serving: 40,
      is_estimate: true,
      source: 'swap',
      swap_id: row.id,
      swap_option: 0,
      logged_at: new Date().toISOString(),
      timezone: 'UTC',
    });
    const { rows } = await db.query<{ chosen_option: number; meal_id: string }>('select chosen_option, meal_id from public.swaps where id = $1', [row.id]);
    expect(rows[0]).toEqual({ chosen_option: 0, meal_id: mealId });
  });

  it('never for someone else, never as an AI flip, and never already chosen', async () => {
    const me = await userWithProfile();
    const other = await userWithProfile();
    await expect(insert(me, 'swaps', flip(other))).rejects.toThrow(/row-level security/);
    await expect(insert(me, 'swaps', flip(me, { origin: 'ai' }))).rejects.toThrow(/row-level security/);
    await expect(insert(me, 'swaps', flip(me, { chosen_option: 1 }))).rejects.toThrow(/row-level security/);
  });
});

describe('swaps: the row the app sends for a built-in flip', () => {
  it('is accepted with its recipes, and a meal logged from it counts as a swap', async () => {
    const me = await userWithProfile();
    const pizza = CRAVINGS[0];
    const swap = {
      id: newMealId(),
      craving: 'pizza',
      original: pizza.original,
      options: pizza.flips.map((f) => ({ name: f.name, gain_line: f.gain_line, portion: f.portion, calories: f.calories, protein_g: f.protein_g, fiber_g: f.fiber_g })),
      recipes: Object.fromEntries(pizza.flips.map((f, i) => [String(i), f.recipe])),
    };
    const row = librarySwapToRow(swap, me);
    await insert(me, 'swaps', { ...row, original: JSON.stringify(row.original), options: JSON.stringify(row.options), recipes: JSON.stringify(row.recipes) });
    const option = swap.options[1];
    const meal = {
      id: newMealId(),
      foodName: option.name,
      portion: option.portion,
      servings: 1,
      caloriesPerServing: option.calories,
      proteinGPerServing: option.protein_g,
      proteinGAtLog: option.protein_g,
      isEstimate: true,
      source: 'swap' as const,
      swapId: swap.id,
      swapOption: 1,
      countsAsSwap: true,
      loggedAt: new Date().toISOString(),
      timezone: 'UTC',
    };
    await insert(me, 'meals', mealToRow(meal, me));
    const { rows } = await db.query<{ chosen_option: number; meal_id: string; origin: string; steps: number }>(
      `select chosen_option, meal_id, origin, jsonb_array_length(recipes->'1'->'steps') as steps from public.swaps where id = $1`,
      [swap.id],
    );
    expect(rows[0]).toEqual({ chosen_option: 1, meal_id: meal.id, origin: 'library', steps: swap.recipes['1'].steps.length });
  });
});
