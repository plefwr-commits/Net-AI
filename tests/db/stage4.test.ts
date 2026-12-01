// Stage 4 database changes: a usual logged again is a meal with source 'recent'.

import type { PGlite } from '@electric-sql/pglite';

import { mealToRow } from '@/offline/supabaseOutboxApi.ts';

import { as, freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function insertMeal(userId: string, source: string) {
  const row = mealToRow(
    {
      id: newMealId(),
      foodName: 'Protein oats',
      portion: '1 bowl',
      servings: 1,
      caloriesPerServing: 320,
      proteinGPerServing: 24,
      proteinGAtLog: 24,
      isEstimate: false,
      source: 'search',
      swapId: null,
      swapOption: null,
      countsAsSwap: false,
      loggedAt: '2026-12-01T14:00:00.000Z',
      timezone: 'America/Chicago',
    },
    userId,
  );
  const values = { ...row, source };
  const cols = Object.keys(values);
  return as(db, 'authenticated', userId, (tx) =>
    tx.query(`insert into public.meals (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(values)),
  );
}

describe('meals: source', () => {
  it("accepts 'recent' for a usual logged again, and still refuses unknown sources", async () => {
    const id = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await insertMeal(id, 'recent');
    await insertMeal(id, 'idea');
    await expect(insertMeal(id, 'copied')).rejects.toThrow(/meals_source_check/);
  });
});
