// Stage 52 database change: the two new events (a Siri, watch or app icon
// request carried out, and Settings > Siri and Apple Watch opened) are
// allowed, and every event the app sends still is.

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

describe('Siri and Apple Watch events', () => {
  it('are allowed, and every event the app sends still is', async () => {
    const me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
    for (const event of ['shortcut_used', 'siri_settings_opened']) expect(ANALYTICS_EVENTS).toContain(event);
    for (const event of ANALYTICS_EVENTS) await expect(insert(me, event)).resolves.toBeDefined();
    await expect(insert(me, 'siri_used')).rejects.toThrow(/events_event_check/);
  });
});
