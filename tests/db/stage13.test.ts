// Stage 13 database changes: built-in flips remember their craving and Home
// gets the flips made back; described workouts keep their distance and Home
// gets every workout with one.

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

async function insert(asUser: string, table: string, row: Record<string, unknown>) {
  const cols = Object.keys(row);
  const marks = cols.map((_, i) => '$' + String(i + 1)).join(', ');
  const values = Object.values(row).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v));
  return as(db, 'authenticated', asUser, (tx) => tx.query('insert into public.' + table + ' (' + cols.join(', ') + ') values (' + marks + ')', values));
}

async function snapshot(asUser: string) {
  const { rows } = await as(db, 'authenticated', asUser, (tx) => tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`));
  return parseSnapshot(rows[0].s).server;
}

function libraryFlip(key: string) {
  const craving = CRAVINGS.find((c) => c.key === key);
  if (!craving) throw new Error(`no ${key}`);
  return {
    id: newMealId(),
    craving: craving.label.toLowerCase(),
    original: craving.original,
    options: craving.flips.map((f) => ({ name: f.name, gain_line: f.gain_line, portion: f.portion, calories: f.calories, protein_g: f.protein_g, fiber_g: f.fiber_g })),
    recipes: Object.fromEntries(craving.flips.map((f, i) => [String(i), f.recipe])),
    key,
  };
}

function flipMeal(swapId: string, option: number) {
  return {
    id: newMealId(),
    foodName: 'A flip',
    portion: '1',
    servings: 1,
    caloriesPerServing: 400,
    proteinGPerServing: 30,
    proteinGAtLog: 30,
    isEstimate: true,
    source: 'swap' as const,
    swapId,
    swapOption: option,
    countsAsSwap: true,
    loggedAt: new Date().toISOString(),
    timezone: 'UTC',
  };
}

describe('the flip collection', () => {
  it('returns each built-in flip made once, and drops it when its meal is deleted', async () => {
    const me = await userWithProfile();
    const pizza = libraryFlip('pizza');
    const pizzaAgain = libraryFlip('pizza');
    const burger = libraryFlip('burger');
    for (const swap of [pizza, pizzaAgain, burger]) await insert(me, 'swaps', librarySwapToRow(swap, me));
    await insert(me, 'meals', mealToRow(flipMeal(pizza.id, 0), me));
    await insert(me, 'meals', mealToRow(flipMeal(pizzaAgain.id, 0), me)); // the same flip, made again
    const burgerMeal = flipMeal(burger.id, 2);
    await insert(me, 'meals', mealToRow(burgerMeal, me));
    expect((await snapshot(me)).flipsCollected).toEqual([
      { key: 'burger', option: 2 },
      { key: 'pizza', option: 0 },
    ]);

    await as(db, 'authenticated', me, (tx) => tx.query('delete from public.meals where id = $1', [burgerMeal.id]));
    expect((await snapshot(me)).flipsCollected).toEqual([{ key: 'pizza', option: 0 }]);
  });

  it("never shows someone else's flips", async () => {
    const me = await userWithProfile();
    const other = await userWithProfile();
    const theirs = libraryFlip('cake');
    await insert(other, 'swaps', librarySwapToRow(theirs, other));
    await insert(other, 'meals', mealToRow(flipMeal(theirs.id, 1), other));
    expect((await snapshot(me)).flipsCollected).toEqual([]);
  });

  it('keeps craving keys tidy and only on built-in flips', async () => {
    const me = await userWithProfile();
    await expect(insert(me, 'swaps', { ...librarySwapToRow(libraryFlip('pizza'), me), library_key: 'Pizza!' })).rejects.toThrow(/swaps_library_key_check/);
    await expect(db.query(`update public.swaps set origin = 'ai' where library_key is not null`)).rejects.toThrow(/swaps_library_key_check/);
  });
});

describe('workout distances', () => {
  const run = (userId: string, km: number | null, date = today()) =>
    workoutToRow(
      {
        id: newMealId(),
        date,
        activity: 'run',
        intensity: 'hard',
        minutes: 28,
        burnLow: 250,
        burnHigh: 370,
        burnLogged: 310,
        loggedAt: new Date().toISOString(),
        note: 'Ran 5k in 28 min',
        distanceKm: km,
      },
      userId,
    );

  it('keeps the distance, and Home gets every workout with one, all time', async () => {
    const me = await userWithProfile();
    await insert(me, 'workouts', run(me, 5));
    await insert(me, 'workouts', run(me, 10, '2025-01-04'));
    await insert(me, 'workouts', run(me, null));
    const server = await snapshot(me);
    expect(server.recentWorkouts?.map((w) => w.distanceKm).sort()).toEqual([5, null]);
    expect(server.distanceWorkouts?.map((d) => [d.date, d.activity, d.minutes, d.distanceKm])).toEqual([
      ['2025-01-04', 'run', 28, 10],
      [today(), 'run', 28, 5],
    ]);
  });

  it('keeps distances believable', async () => {
    const me = await userWithProfile();
    await expect(insert(me, 'workouts', run(me, 0))).rejects.toThrow(/workouts_distance_km_check/);
    await expect(insert(me, 'workouts', run(me, 401))).rejects.toThrow(/workouts_distance_km_check/);
  });
});
