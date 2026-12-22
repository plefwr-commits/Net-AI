// Premium Part 3: nothing draws dish pictures any more, so the drawing counts
// and the function that claimed them are gone from the database.

import type { PGlite } from '@electric-sql/pglite';

import { freshDb } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

it('keeps no drawing counts, and has no way to claim a drawing', async () => {
  const { rows } = await db.query<{ tables: string | null; functions: number }>(
    `select to_regclass('public.food_image_usage')::text as tables, (select count(*)::int from pg_proc where proname = 'claim_food_image') as functions`,
  );
  expect(rows).toEqual([{ tables: null, functions: 0 }]);
});
