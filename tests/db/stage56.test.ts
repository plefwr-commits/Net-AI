// Stage 56 database change: the streak freeze events are allowed, and every
// event the app sends still is. Freezes come from the days with a meal, so
// nothing else changes.

import type { PGlite } from '@electric-sql/pglite';

import { ANALYTICS_EVENTS } from '@core/events.ts';

import { as, freshDb, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const insert = (me: string, event: string) =>
  as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event]));

describe('the streak freeze events', () => {
  it('are allowed, and every event the app sends still is', async () => {
    const me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
    for (const event of ['freeze_earned', 'freeze_saved_shown', 'freezes_opened']) expect(ANALYTICS_EVENTS).toContain(event);
    for (const event of ANALYTICS_EVENTS) await expect(insert(me, event)).resolves.toBeDefined();
    await expect(insert(me, 'freeze_bought')).rejects.toThrow(/events_event_check/);
  });
});
