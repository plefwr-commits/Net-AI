// Stage 11 database changes: Make it yours on the profile, and the new events.

import type { PGlite } from '@electric-sql/pglite';

import { as, freshDb, newUserId } from './pg.ts';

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

const update = (id: string, set: string, params: unknown[] = []) =>
  as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set ${set} where id = $1`, [id, ...params]));

describe('profiles: Make it yours', () => {
  it('starts with no name or focus, eating everything and avoiding nothing', async () => {
    const id = await userWithProfile();
    const { rows } = await db.query('select display_name, focus, diet, avoid from public.profiles where id = $1', [id]);
    expect(rows[0]).toEqual({ display_name: null, focus: null, diet: 'any', avoid: [] });
  });

  it('saves a name, a focus, a diet and foods to avoid', async () => {
    const id = await userWithProfile();
    await update(id, `display_name = $2, focus = 'strength', diet = 'vegan', avoid = array['soy', 'gluten']`, ['Sam']);
    const { rows } = await db.query('select display_name, focus, diet, avoid from public.profiles where id = $1', [id]);
    expect(rows[0]).toEqual({ display_name: 'Sam', focus: 'strength', diet: 'vegan', avoid: ['soy', 'gluten'] });
  });

  it('refuses unknown choices and over-long names', async () => {
    const id = await userWithProfile();
    await expect(update(id, `focus = 'abs'`)).rejects.toThrow(/focus_check/);
    await expect(update(id, `diet = 'keto'`)).rejects.toThrow(/diet_check/);
    await expect(update(id, `avoid = array['cats']`)).rejects.toThrow(/avoid_check/);
    await expect(update(id, `display_name = $2`, ['x'.repeat(41)])).rejects.toThrow(/display_name_check/);
    await expect(update(id, `display_name = ''`)).rejects.toThrow(/display_name_check/);
  });
});

describe('events: Stage 11', () => {
  it('accepts the Make it yours and Health hub events', async () => {
    const id = await userWithProfile();
    for (const event of ['personal_set', 'health_viewed', 'health_detail_opened', 'water_logged']) {
      await as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [id, event]),
      );
    }
  });
});
