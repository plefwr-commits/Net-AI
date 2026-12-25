// Launch metrics (supabase/queries/launch_metrics.sql): every block runs against
// the real schema, and retention counts the right days.

import fs from 'node:fs';
import path from 'node:path';

import type { PGlite } from '@electric-sql/pglite';

import { freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

function blocks(): Map<string, string> {
  const sql = fs.readFileSync(path.join(__dirname, '../../supabase/queries/launch_metrics.sql'), 'utf8');
  const out = new Map<string, string>();
  for (const part of sql.split(/^-- name: /m).slice(1)) {
    const name = part.slice(0, part.indexOf('\n')).trim();
    out.set(name, part.slice(part.indexOf('\n') + 1));
  }
  return out;
}

/** A person who set up `daysAgo` days ago (at noon New York time) and logged on the given app days. */
async function person(daysAgo: number, loggedDays: number[], over: { guest?: boolean; source?: string } = {}): Promise<string> {
  const id = newUserId();
  const setupAt = `(date_trunc('day', now() at time zone 'America/New_York') - interval '${daysAgo} days' + interval '12 hours') at time zone 'America/New_York'`;
  await db.query('insert into auth.users (id, is_anonymous) values ($1, $2)', [id, over.guest ?? false]);
  await db.query(
    `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding, created_at)
     values ($1, 'maintain', 'female', date '1990-05-05', 165, 70, false, ${setupAt})`,
    [id],
  );
  for (const day of loggedDays) {
    await db.query(
      `insert into public.meals (id, user_id, food_name, portion, servings, calories_per_serving, protein_g_per_serving,
         protein_g_at_log, is_estimate, source, logged_at, timezone)
       values ($1, $2, 'Chicken bowl', '1 bowl', 1, 520, 40, 40, true, $3, ${setupAt} + interval '${day} days', 'America/New_York')`,
      [newMealId(), id, over.source ?? 'photo'],
    );
  }
  return id;
}

describe('Launch metrics', () => {
  it('every block runs against the real schema', async () => {
    const all = blocks();
    expect([...all.keys()]).toEqual([
      'testers_last_21_days',
      'retention_by_week',
      'funnel_last_30_days',
      'logging_methods_last_14_days',
      'feature_use_last_14_days',
      'menu_scan_speed',
      'plus_now',
      'daily_loggers_last_30_days',
    ]);
    for (const sql of all.values()) await db.query(sql);
  });

  it('counts everyone in the weeks and the steps from setup to paying', async () => {
    await person(20, [0, 1, 7]);
    await person(20, [0]);
    await person(20, [1, 3, 9], { guest: true, source: 'search' });
    await person(0, [0]); // today: too new for day 1 or day 7
    const { rows } = await db.query<{ people: number }>(blocks().get('retention_by_week')!);
    expect(rows.reduce((acc, r) => acc + Number(r.people), 0)).toBe(4);

    const funnel = await db.query<{ step: string; people: number }>(blocks().get('funnel_last_30_days')!);
    const step = (name: string) => Number(funnel.rows.find((r) => r.step === name)?.people);
    expect(step('finished setup')).toBe(4);
    expect(step('made an account (not a guest)')).toBe(3);
    expect(step('logged a meal')).toBe(4);
    expect(step('scanned a photo')).toBe(3);
    expect(step('logged on 3 different days')).toBe(2);
  });

  it('shows each new tester as a number, never a name, a weight or how they feel', async () => {
    const id = await person(5, [0, 1, 1, 3], { guest: true });
    // They opened the app again on day 4 and logged nothing.
    await db.query(`insert into public.events (user_id, event, occurred_at) select $1, 'progress_viewed', created_at + interval '4 days' from public.profiles where id = $1`, [id]);
    const sql = blocks().get('testers_last_21_days')!.replace("interval '21 days'", `interval '21 days' and p.id = '${id}'`);
    const { rows } = await db.query<Record<string, unknown>>(sql);
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]!)).toEqual(['person', 'started', 'days_used', 'meals', 'from_a_photo', 'last_used']);
    expect(rows[0]).toMatchObject({ person: 'Person 1' });
    expect([rows[0]!.days_used, rows[0]!.meals, rows[0]!.from_a_photo].map(Number)).toEqual([4, 4, 4]);
  });

  it('says how long Menu Scan takes, by how many pages', async () => {
    const id = await person(3, [0]);
    const at = async (event: string, props: object) => void (await db.query('insert into public.events (user_id, event, props, occurred_at) values ($1, $2, $3, now())', [id, event, JSON.stringify(props)]));
    for (const ms of [6000, 7000, 8000]) await at('menu_scan_succeeded', { pages: 1, dishes: 30, ms });
    await at('menu_scan_failed', { pages: 1, reason: 'unreadable' });
    await at('menu_scan_succeeded', { pages: 3, dishes: 90, ms: 11000 });
    const { rows } = await db.query<Record<string, string>>(blocks().get('menu_scan_speed')!);
    const seen = rows.map((r) => [r.pages, r.worked, r.did_not, r.usual_seconds, r.dishes].map(Number));
    expect(seen).toEqual([
      [1, 3, 1, 7, 30],
      [3, 1, 0, 11, 90],
    ]);
  });

  it('works out day 1 and day 7 rates exactly for one week of people', async () => {
    // Run the retention query over just these people, by scoping it to their ids.
    const ids = [await person(30, [0, 1, 7]), await person(30, [0, 1]), await person(30, [0]), await person(30, [2, 8])];
    const sql = blocks()
      .get('retention_by_week')!
      .replace('from public.profiles p\n', `from public.profiles p where p.id in (${ids.map((id) => `'${id}'`).join(', ')})\n`);
    const { rows } = await db.query<Record<string, string>>(sql);
    const sum = (key: string) => rows.reduce((acc, r) => acc + Number(r[key]) * Number(r.people), 0) / 100;
    expect(rows.reduce((acc, r) => acc + Number(r.people), 0)).toBe(4);
    expect(sum('logged_day_0_pct')).toBeCloseTo(3);
    expect(sum('logged_day_1_pct')).toBeCloseTo(2);
    expect(sum('logged_day_7_pct')).toBeCloseTo(1);
    expect(sum('logged_week_2_pct')).toBeCloseTo(2);
  });
});
