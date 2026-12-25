// Menu Scan's database update: a dish from a menu is a meal like any other,
// and the four events are taken.

import type { PGlite } from '@electric-sql/pglite';

import { as, freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function user(): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  return id;
}

const insert = (me: string, id: string, source: string) =>
  as(db, 'authenticated', me, (tx) =>
    tx.query(
      `insert into public.meals (id, user_id, food_name, portion, servings, calories_per_serving, protein_g_per_serving, protein_g_at_log, is_estimate, source, logged_at, timezone)
       values ($1, $2, 'Grilled salmon', '1 order', 0.5, 580, 40, 20, true, $3, now(), 'America/Chicago')`,
      [id, me, source],
    ),
  );

describe('Menu Scan in the database', () => {
  it("saves a dish as 'menu', and it can be changed and deleted", async () => {
    const me = await user();
    const id = newMealId();
    await insert(me, id, 'menu');
    await as(db, 'authenticated', me, (tx) => tx.query('update public.meals set servings = 1 where id = $1', [id]));
    const { rows } = await db.query<{ source: string; servings: string }>('select source, servings from public.meals where id = $1', [id]);
    expect(rows.map((r) => [r.source, Number(r.servings)])).toEqual([['menu', 1]]);
    await as(db, 'authenticated', me, (tx) => tx.query('delete from public.meals where id = $1', [id]));
    expect((await db.query('select 1 from public.meals where id = $1', [id])).rows).toEqual([]);
    await expect(insert(me, newMealId(), 'restaurant')).rejects.toThrow(/meals_source_check/);
  });

  it('takes its four events', async () => {
    const me = await user();
    for (const event of ['menu_scan_started', 'menu_scan_succeeded', 'menu_scan_failed', 'menu_dish_logged']) {
      await as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event]));
    }
    expect((await db.query('select 1 from public.events where user_id = $1', [me])).rows).toHaveLength(4);
  });
});
