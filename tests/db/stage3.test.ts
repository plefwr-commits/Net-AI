// Stage 3 database changes: activity level and the new events.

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

describe('profiles: activity level', () => {
  it('defaults to light (Some walking, the Stage 1 factor) with burn share 50', async () => {
    const id = await userWithProfile();
    const { rows } = await db.query<{ activity_level: string; burn_share: number }>(
      'select activity_level, burn_share from public.profiles where id = $1',
      [id],
    );
    expect(rows[0]).toEqual({ activity_level: 'light', burn_share: 50 });
  });

  it('only accepts the four levels, and the user can change their own', async () => {
    const id = await userWithProfile();
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set activity_level = 'very_active' where id = $1`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set activity_level = 'athlete' where id = $1`, [id])),
    ).rejects.toThrow(/activity_level_check/);
  });
});

describe('events: Stage 3', () => {
  it('accepts the activity and workout events', async () => {
    const id = await userWithProfile();
    for (const event of ['activity_level_set', 'workout_logged', 'workout_deleted', 'burn_share_changed']) {
      await as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [id, event]),
      );
    }
  });
});
