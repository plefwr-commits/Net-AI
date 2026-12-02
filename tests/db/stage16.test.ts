// Stage 16 database changes: a public bucket of food pictures, and daily
// limits on drawing new ones that only the Edge Function can touch.

import type { PGlite } from '@electric-sql/pglite';

import { as, freshDb, newUserId } from './pg.ts';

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

const claim = (userId: string, day: string, userMax = 2, dayMax = 3) =>
  as(db, 'service_role', null, (tx) =>
    tx.query<{ ok: boolean }>('select public.claim_food_image($1, $2, $3, $4) as ok', [userId, day, userMax, dayMax]).then((r) => r.rows[0].ok),
  );

describe('food pictures', () => {
  it('has a public bucket for them', async () => {
    const { rows } = await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'food-images'`);
    expect(rows).toEqual([{ public: true }]);
  });

  it('limits new pictures per user and for everyone, per day', async () => {
    const a = await user();
    const b = await user();
    expect(await claim(a, '2026-12-02')).toBe(true);
    expect(await claim(a, '2026-12-02')).toBe(true);
    expect(await claim(a, '2026-12-02')).toBe(false); // a's 2 for the day
    expect(await claim(b, '2026-12-02')).toBe(true);
    expect(await claim(b, '2026-12-02')).toBe(false); // everyone's 3 for the day
    expect(await claim(a, '2026-12-03')).toBe(true); // a new day
  });

  it('keeps the counts away from the phone', async () => {
    const me = await user();
    await expect(as(db, 'authenticated', me, (tx) => tx.query('select * from public.food_image_usage'))).rejects.toThrow(/permission denied/);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query('select public.claim_food_image($1, $2, 100, 100)', [me, '2026-12-02'])),
    ).rejects.toThrow(/permission denied/);
  });

  it("forgets a user's counts when the account is deleted", async () => {
    const me = await user();
    await claim(me, '2026-12-04', 5, 50);
    await db.query('delete from auth.users where id = $1', [me]);
    const { rows } = await db.query('select * from public.food_image_usage where user_id = $1', [me]);
    expect(rows).toEqual([]);
  });
});
