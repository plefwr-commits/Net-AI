// Stage 3 database changes: activity level, workouts, and the new events.

import type { PGlite } from '@electric-sql/pglite';

import { parseSnapshot } from '@/home/parseSnapshot.ts';
import { workoutToRow } from '@/offline/supabaseOutboxApi.ts';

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
  it('accepts the activity, workout and meal ideas events', async () => {
    const id = await userWithProfile();
    for (const event of [
      'activity_level_set', 'workout_logged', 'workout_deleted', 'burn_share_changed',
      'meal_ideas_opened', 'meal_ideas_dealt', 'meal_idea_logged',
    ]) {
      await as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [id, event]),
      );
    }
  });
});

function workout(over: Partial<ReturnType<typeof workoutToRow>> & { userId: string }) {
  const { userId, ...rest } = over;
  return {
    ...workoutToRow(
      {
        id: newMealId(),
        date: '2026-12-02',
        activity: 'run',
        intensity: 'moderate',
        minutes: 30,
        burnLow: 250,
        burnHigh: 370,
        burnLogged: 310,
        loggedAt: '2026-12-02T13:00:00.000Z',
      },
      userId,
    ),
    ...rest,
  };
}

async function insertWorkout(asUser: string, row: Record<string, unknown>) {
  const cols = Object.keys(row);
  return as(db, 'authenticated', asUser, (tx) =>
    tx.query(`insert into public.workouts (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(row)),
  );
}

const removeWorkout = (asUser: string, id: string) =>
  as(db, 'authenticated', asUser, (tx) => tx.query('DELETE FROM public.workouts WHERE id = $1', [id]));
const visibleWorkouts = (asUser: string) => as(db, 'authenticated', asUser, (tx) => tx.query('select id from public.workouts'));

describe('workouts', () => {
  it("a user logs and removes their own, and never sees or touches anyone else's", async () => {
    const me = await userWithProfile();
    const other = await userWithProfile();
    const mine = workout({ userId: me });
    await insertWorkout(me, mine);
    await expect(insertWorkout(me, workout({ userId: other }))).rejects.toThrow(/row-level security/);
    expect((await visibleWorkouts(other)).rows).toEqual([]);
    await removeWorkout(other, mine.id);
    expect((await visibleWorkouts(me)).rows).toHaveLength(1);
    await removeWorkout(me, mine.id);
    expect((await visibleWorkouts(me)).rows).toEqual([]);
  });

  it('cannot be edited, and keeps to the activity, effort, minutes and burn rules', async () => {
    const me = await userWithProfile();
    const row = workout({ userId: me });
    await insertWorkout(me, row);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query('update public.workouts set burn_logged = 5000 where id = $1', [row.id])),
    ).rejects.toThrow(/permission denied/);
    await expect(insertWorkout(me, { ...workout({ userId: me }), activity: 'skydiving' })).rejects.toThrow(/workouts_activity_check/);
    await expect(insertWorkout(me, { ...workout({ userId: me }), intensity: 'extreme' })).rejects.toThrow(/intensity_check/);
    await expect(insertWorkout(me, workout({ userId: me, duration_min: 400 }))).rejects.toThrow(/workouts_minutes_range/);
    await expect(insertWorkout(me, workout({ userId: me, burn_logged: 500 }))).rejects.toThrow(/workouts_burn_order/);
  });

  it("comes back in Home's one request, with the profile's burn share", async () => {
    const me = await userWithProfile();
    // Today's app day in UTC (the day starts at 2am).
    const today = new Date(Date.now() - 2 * 3600_000).toISOString().slice(0, 10);
    const row = workout({ userId: me, date: today });
    await insertWorkout(me, row);
    const { rows } = await as(db, 'authenticated', me, (tx) =>
      tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`),
    );
    const parsed = parseSnapshot(rows[0].s);
    expect(parsed.server.recentWorkouts).toEqual([
      expect.objectContaining({ id: row.id, date: today, activity: 'run', intensity: 'moderate', minutes: 30, burnLow: 250, burnHigh: 370, burnLogged: 310 }),
    ]);
    expect(parsed.profileRow?.burn_share).toBe(50);
    expect(parsed.profileRow?.activity_level).toBe('light');
  });

  it('Stage 10: also returns per-day workout totals over all history, beyond the 35-day rows', async () => {
    const me = await userWithProfile();
    const today = new Date(Date.now() - 2 * 3600_000).toISOString().slice(0, 10);
    const longAgo = new Date(Date.parse(today) - 90 * 86_400_000).toISOString().slice(0, 10);
    await insertWorkout(me, workout({ userId: me, date: longAgo, duration_min: 60 }));
    await insertWorkout(me, workout({ userId: me, date: longAgo, duration_min: 20 }));
    await insertWorkout(me, workout({ userId: me, date: today, duration_min: 45 }));
    const { rows } = await as(db, 'authenticated', me, (tx) =>
      tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`),
    );
    const parsed = parseSnapshot(rows[0].s);
    expect(parsed.server.recentWorkouts).toHaveLength(1);
    expect(parsed.server.workoutDays).toEqual([
      { date: longAgo, count: 2, minutes: 80, longest: 60 },
      { date: today, count: 1, minutes: 45, longest: 45 },
    ]);
  });
});
