// Stage 53 database change: picking a language is an allowed event, and every
// event the app sends still is.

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

describe('the language event', () => {
  it('is allowed, and every event the app sends still is', async () => {
    const me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
    expect(ANALYTICS_EVENTS).toContain('language_set');
    for (const event of ANALYTICS_EVENTS) await expect(insert(me, event)).resolves.toBeDefined();
    await expect(insert(me, 'language_changed')).rejects.toThrow(/events_event_check/);
  });
});
