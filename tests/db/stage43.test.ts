// Stage 43 database changes: a meal can carry its plants and fiber per serving,
// both optional; Home's snapshot sends them back; the garden events are allowed.

import type { PGlite } from '@electric-sql/pglite';

import type { MealRecord } from '@core/meals.ts';

import { parseSnapshot } from '@/home/parseSnapshot.ts';
import { mealToRow } from '@/offline/supabaseOutboxApi.ts';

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

function meal(extra: Partial<MealRecord> = {}): MealRecord {
  return {
    id: newMealId(),
    foodName: 'Burrito bowl',
    portion: '1 bowl',
    servings: 1,
    caloriesPerServing: 650,
    proteinGPerServing: 42,
    proteinGAtLog: 42,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: new Date(Date.now() - 60_000).toISOString(),
    timezone: 'UTC',
    ...extra,
  };
}

async function insert(userId: string, record: MealRecord) {
  const row = mealToRow(record, userId);
  const cols = Object.keys(row);
  return as(db, 'authenticated', userId, (tx) =>
    tx.query(`insert into public.meals (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`, Object.values(row)),
  );
}

async function snapshotMeals(userId: string) {
  const { rows } = await as(db, 'authenticated', userId, (tx) => tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`));
  return parseSnapshot(rows[0].s).server.recentMeals;
}

describe('plants and fiber on meals', () => {
  it('come back with Home when a meal has them, and stay empty when it does not', async () => {
    const me = await user();
    const withPlants = meal({ plants: ['black beans', 'corn', 'onion'], fiberGPerServing: 12.5 });
    const plain = meal({ foodName: 'Grilled chicken' });
    await insert(me, withPlants);
    await insert(me, plain);
    const back = await snapshotMeals(me);
    expect(back.find((m) => m.id === withPlants.id)).toMatchObject({ plants: ['black beans', 'corn', 'onion'], fiberGPerServing: 12.5 });
    expect(back.find((m) => m.id === plain.id)).toMatchObject({ plants: null, fiberGPerServing: null });
  });

  it('refuse impossible fiber, too many plants, an empty or overlong plant, or a gap in the list', async () => {
    const me = await user();
    await expect(insert(me, meal({ fiberGPerServing: 250 }))).rejects.toThrow(/fiber_g_per_serving/);
    await expect(insert(me, meal({ fiberGPerServing: -1 }))).rejects.toThrow(/fiber_g_per_serving/);
    await expect(insert(me, meal({ plants: Array.from({ length: 17 }, (_, i) => `plant ${i}`) }))).rejects.toThrow(/plants_check/);
    await expect(insert(me, meal({ plants: [''] }))).rejects.toThrow(/meals_plant_keys_short/);
    await expect(insert(me, meal({ plants: ['x'.repeat(41)] }))).rejects.toThrow(/meals_plant_keys_short/);
    await expect(insert(me, meal({ plants: ['corn', null as unknown as string] }))).rejects.toThrow(/plants_check/);
    await expect(insert(me, meal({ plants: Array.from({ length: 16 }, (_, i) => `plant ${i}`), fiberGPerServing: 30 }))).resolves.toBeDefined();
  });

  it('allows the garden events', async () => {
    const me = await user();
    for (const event of ['garden_opened', 'garden_stage']) {
      await expect(
        as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event])),
      ).resolves.toBeDefined();
    }
  });
});
