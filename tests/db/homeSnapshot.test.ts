// The home_snapshot function: Home's single request.

import type { PGlite } from '@electric-sql/pglite';

import { parseSnapshot } from '@/home/parseSnapshot.ts';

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
      `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg) values ($1, 'lose', 'female', '1990-05-05', 165, 70)`,
      [id],
    ),
  );
  return id;
}

async function logMeal(userId: string, loggedAtSql: string, over: { kcal?: number; protein?: number; swapId?: string; option?: number } = {}) {
  const id = newMealId();
  await as(db, 'authenticated', userId, (tx) =>
    tx.query(
      `insert into public.meals (id, user_id, food_name, portion, calories_per_serving, protein_g_per_serving, is_estimate, source, swap_id, swap_option, logged_at, timezone)
       values ($1, $2, 'Meal', '1 plate', $3, $4, true, $5, $6, $7, ${loggedAtSql}, 'America/Chicago')`,
      [id, userId, over.kcal ?? 500, over.protein ?? 40, over.swapId ? 'swap' : 'photo', over.swapId ?? null, over.option ?? null],
    ),
  );
  return id;
}

async function snapshot(userId: string, tz = 'America/Chicago') {
  const { rows } = await as(db, 'authenticated', userId, (tx) =>
    tx.query<{ s: Record<string, unknown> }>('select public.home_snapshot($1) as s', [tz]),
  );
  return rows[0].s;
}

describe('home_snapshot', () => {
  it('returns the profile, app-day totals and recent meals in one response', async () => {
    const id = await userWithProfile();
    // Yesterday afternoon, and 1:30am today (which belongs to yesterday's app day).
    await logMeal(id, `(date_trunc('day', now() at time zone 'America/Chicago') - interval '9 hours') at time zone 'America/Chicago'`);
    await logMeal(id, `(date_trunc('day', now() at time zone 'America/Chicago') + interval '90 minutes') at time zone 'America/Chicago'`);
    const raw = await snapshot(id);
    expect((raw.profile as { goal: string }).goal).toBe('lose');
    const parsed = parseSnapshot(raw);
    expect(parsed.server.recentMeals).toHaveLength(2);
    expect(parsed.server.days).toHaveLength(1);
    expect(parsed.server.days[0]).toMatchObject({ mealCount: 2, calories: 1000, proteinG: 80, rewardProteinG: 80 });
    expect(parsed.server.recentMeals[0].loggedAt).toMatch(/Z$/);
  });

  it('counts reward protein as the lower of now and at log, after an edit', async () => {
    const id = await userWithProfile();
    const mealId = await logMeal(id, 'now()', { protein: 30 });
    await as(db, 'authenticated', id, (tx) => tx.query('update public.meals set servings = 2 where id = $1', [mealId]));
    const days = parseSnapshot(await snapshot(id)).server.days;
    expect(days.at(-1)).toMatchObject({ proteinG: 60, rewardProteinG: 30 });
  });

  it('marks chosen swap meals and counts swaps before the window', async () => {
    const id = await userWithProfile();
    const swapIds: string[] = [];
    for (let i = 0; i < 2; i++) {
      const { rows } = await as(db, 'service_role', null, (tx) =>
        tx.query<{ id: string }>(
          `insert into public.swaps (user_id, craving, original, options) values ($1, 'Blizzard', '{}', '[{}, {}, {}]') returning id`,
          [id],
        ),
      );
      swapIds.push(rows[0].id);
    }
    await logMeal(id, `now() - interval '60 days'`, { swapId: swapIds[0], option: 0 });
    await logMeal(id, 'now()', { swapId: swapIds[1], option: 2 });
    const parsed = parseSnapshot(await snapshot(id));
    expect(parsed.server.swapCountBefore).toBe(1);
    expect(parsed.server.recentMeals.filter((m) => m.countsAsSwap)).toHaveLength(1);
  });

  it('falls back to UTC for an unknown timezone and refuses anonymous callers', async () => {
    const id = await userWithProfile();
    expect((await snapshot(id, 'Mars/Olympus')).time_zone).toBe('UTC');
    await expect(as(db, 'anon', null, (tx) => tx.query(`select public.home_snapshot('UTC')`))).rejects.toThrow(/permission denied/);
  });

  it("never includes someone else's meals", async () => {
    const me = await userWithProfile();
    const other = await userWithProfile();
    await logMeal(other, 'now()');
    expect(parseSnapshot(await snapshot(me)).server.recentMeals).toHaveLength(0);
  });
});
