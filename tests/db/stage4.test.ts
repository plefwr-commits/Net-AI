// Stage 4 and 5 database changes: a usual logged again is a meal with source
// 'recent'; Home's look (rings or orb, and a color theme) lives on the profile.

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

describe('profiles: look (Stage 5)', () => {
  it('defaults to the rings in lime, and only accepts the known looks', async () => {
    const id = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [id]);
    await as(db, 'authenticated', id, (tx) =>
      tx.query(`insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg) values ($1, 'lose', 'female', '1990-05-05', 165, 70)`, [id]),
    );
    const { rows } = await db.query<{ home_style: string; theme: string }>('select home_style, theme from public.profiles where id = $1', [id]);
    expect(rows[0]).toEqual({ home_style: 'rings', theme: 'lime' });
    // Stage 29: protein leads unless picked otherwise, and only the three choices are kept.
    const lead = await db.query<{ calorie_view: string }>('select calorie_view from public.profiles where id = $1', [id]);
    expect(lead.rows[0].calorie_view).toBe('protein_first');
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set calorie_view = 'protein_only' where id = $1`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set calorie_view = 'calories_only' where id = $1`, [id])),
    ).rejects.toThrow(/calorie_view_check/);
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set home_style = 'orb', theme = 'ocean' where id = $1`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set theme = 'violet' where id = $1`, [id])),
    ).rejects.toThrow(/theme_check/);
    // The looks unlocked by level (Stage 6).
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set theme = 'aurora' where id = $1`, [id]));
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set theme = 'electric' where id = $1`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set home_style = 'bars' where id = $1`, [id])),
    ).rejects.toThrow(/home_style_check/);
  });
});
