// Stage 17 database changes: your cookbook. Recipes saved with the heart or
// cooked in Chef mode, each cook its own row, all back with Home's request,
// kept private, carried over when a guest signs up, gone with the account.

import type { PGlite } from '@electric-sql/pglite';

import type { CookbookRecipe } from '@core/homeSnapshot.ts';

import { parseSnapshot } from '@/home/parseSnapshot.ts';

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

const recipe = (name: string): CookbookRecipe => ({
  name,
  emoji: null,
  proteinG: 38,
  calories: 520,
  minutes: 20,
  ingredients: ['2 flatbreads', '150 g chicken'],
  steps: ['Heat the oven.', 'Build it.', 'Bake 8 min.'],
});

// What the phone sends (supabaseOutboxApi): the heart is an upsert; a cook
// adds the recipe if it's new (keeping an existing heart), then the cook.
const put = (me: string, slug: string, saved: boolean, at: string) =>
  as(db, 'authenticated', me, (tx) =>
    tx.query(
      `insert into public.cookbook (user_id, slug, recipe, saved, updated_at) values ($1, $2, $3, $4, $5)
       on conflict (user_id, slug) do update set recipe = excluded.recipe, saved = excluded.saved, updated_at = excluded.updated_at`,
      [me, slug, JSON.stringify(recipe(slug)), saved, at],
    ),
  );
const cook = (me: string, slug: string, id: string, at: string) =>
  as(db, 'authenticated', me, async (tx) => {
    await tx.query(
      `insert into public.cookbook (user_id, slug, recipe, updated_at) values ($1, $2, $3, $4) on conflict (user_id, slug) do nothing`,
      [me, slug, JSON.stringify(recipe(slug)), at],
    );
    await tx.query(`insert into public.cookbook_cooks (id, user_id, slug, cooked_at) values ($1, $2, $3, $4) on conflict (id) do nothing`, [id, me, slug, at]);
  });

async function snapshot(me: string) {
  const { rows } = await as(db, 'authenticated', me, (tx) => tx.query<{ s: Record<string, unknown> }>(`select public.home_snapshot('UTC') as s`));
  return parseSnapshot(rows[0].s).server;
}

describe('your cookbook', () => {
  it('comes back with Home, and a retried cook counts once', async () => {
    const me = await user();
    await put(me, 'greek-yogurt-bowl', true, '2026-12-01T08:00:00Z');
    const first = newMealId();
    await cook(me, 'chicken-pesto-flatbread', first, '2026-12-01T19:00:00Z');
    await cook(me, 'chicken-pesto-flatbread', first, '2026-12-01T19:00:00Z'); // the outbox retried
    await cook(me, 'chicken-pesto-flatbread', newMealId(), '2026-12-02T19:00:00Z');
    await cook(me, 'greek-yogurt-bowl', newMealId(), '2026-12-02T08:00:00Z'); // cooking keeps the heart

    const server = await snapshot(me);
    expect(server.cookbook?.map((c) => [c.slug, c.saved])).toEqual([
      ['chicken-pesto-flatbread', false],
      ['greek-yogurt-bowl', true],
    ]);
    expect(server.cookbook?.[0].recipe).toEqual(recipe('chicken-pesto-flatbread'));
    expect(server.cookbookCooks?.map((k) => [k.slug, k.cookedAt.slice(0, 10)])).toEqual([
      ['chicken-pesto-flatbread', '2026-12-01'],
      ['greek-yogurt-bowl', '2026-12-02'],
      ['chicken-pesto-flatbread', '2026-12-02'],
    ]);

    await put(me, 'greek-yogurt-bowl', false, '2026-12-02T09:00:00Z'); // the heart, off
    expect((await snapshot(me)).cookbook?.find((c) => c.slug === 'greek-yogurt-bowl')?.saved).toBe(false);
  });

  it("is private: nobody else's, and nothing for signed-out phones", async () => {
    const me = await user();
    const other = await user();
    await put(other, 'their-dish', true, '2026-12-01T08:00:00Z');
    await cook(other, 'their-dish', newMealId(), '2026-12-01T09:00:00Z');
    const server = await snapshot(me);
    expect(server.cookbook).toEqual([]);
    expect(server.cookbookCooks).toEqual([]);
    await put(me, 'their-dish', false, '2026-12-02T08:00:00Z'); // the same dish is mine to keep separately
    expect((await db.query('select saved from public.cookbook where user_id = $1', [other])).rows).toEqual([{ saved: true }]);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.cookbook (user_id, slug, recipe) values ($1, 'x', '{}')`, [other])),
    ).rejects.toThrow(/row-level security/);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.cookbook_cooks (id, user_id, slug) values ($1, $2, 'their-dish')`, [newMealId(), other])),
    ).rejects.toThrow(/row-level security/);
    await expect(as(db, 'anon', null, (tx) => tx.query('select * from public.cookbook'))).rejects.toThrow(/permission denied/);
    await expect(as(db, 'authenticated', me, (tx) => tx.query('delete from public.cookbook_cooks'))).rejects.toThrow(/permission denied/);
  });

  it('keeps names tidy, recipes small, and cooks tied to a recipe', async () => {
    const me = await user();
    await expect(put(me, 'Pizza Night!', true, '2026-12-01T08:00:00Z')).rejects.toThrow(/cookbook_slug_check/);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.cookbook (user_id, slug, recipe) values ($1, 'big', $2)`, [me, JSON.stringify({ steps: ['x'.repeat(9000)] })])),
    ).rejects.toThrow(/cookbook_recipe_check/);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.cookbook_cooks (id, user_id, slug) values ($1, $2, 'never-saved')`, [newMealId(), me])),
    ).rejects.toThrow(/foreign key/);
  });

  it('comes along when a guest signs up (a heart on either stays), and goes with the account', async () => {
    const guest = await user();
    const me = await user();
    await put(guest, 'greek-yogurt-bowl', true, '2026-12-01T08:00:00Z');
    await cook(guest, 'greek-yogurt-bowl', newMealId(), '2026-12-01T09:00:00Z');
    await cook(guest, 'chicken-pesto-flatbread', newMealId(), '2026-12-01T19:00:00Z');
    await put(me, 'chicken-pesto-flatbread', true, '2026-11-20T08:00:00Z');
    await cook(me, 'chicken-pesto-flatbread', newMealId(), '2026-11-20T19:00:00Z');

    await as(db, 'service_role', null, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, me]));
    await db.query('delete from auth.users where id = $1', [guest]);

    const server = await snapshot(me);
    expect(Object.fromEntries((server.cookbook ?? []).map((c) => [c.slug, c.saved]))).toEqual({ 'greek-yogurt-bowl': true, 'chicken-pesto-flatbread': true });
    expect(server.cookbookCooks?.map((k) => k.slug).sort()).toEqual(['chicken-pesto-flatbread', 'chicken-pesto-flatbread', 'greek-yogurt-bowl']);

    await db.query('delete from auth.users where id = $1', [me]);
    const { rows } = await db.query<{ n: number }>(
      'select (select count(*) from public.cookbook where user_id = $1) + (select count(*) from public.cookbook_cooks where user_id = $1) as n',
      [me],
    );
    expect(Number(rows[0].n)).toBe(0);
  });
});
