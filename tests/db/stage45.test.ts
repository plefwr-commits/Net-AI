// Stage 45 database changes: none for the data itself (numbers off, fullness
// ratings and the safety net stay on the phone); only the new events are allowed.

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

describe('Numbers off and safety net events', () => {
  it('are allowed, and every event the app sends still is', async () => {
    const me = newUserId();
    await db.query('insert into auth.users (id) values ($1)', [me]);
    for (const event of ['numbers_off_set', 'fullness_checked', 'care_shown', 'care_action', 'support_opened', 'support_contact']) {
      expect(ANALYTICS_EVENTS).toContain(event);
    }
    for (const event of ANALYTICS_EVENTS) {
      await expect(
        as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event])),
      ).resolves.toBeDefined();
    }
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, 'fullness_uploaded', '{}', now())`, [me])),
    ).rejects.toThrow(/events_event_check/);
  });
});
