// Stage 50 database changes: Net AI Plus. People read only their own Plus row
// and can't write it (only the webhook can, as the server); the event log is
// server-only and holds nothing about the person; rows go when the account
// does; a guest who signs in brings their Plus along; and the Plus events are
// allowed.

import type { PGlite } from '@electric-sql/pglite';

import { ANALYTICS_EVENTS } from '@core/events.ts';
import { NO_PLUS, rowFromRecord } from '@core/plus.ts';

import { as, freshDb, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function addUser(): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  return id;
}

interface Plus {
  active?: boolean;
  step?: number | null;
  pending?: number | null;
  months?: number;
  stepMonths?: number[];
  willRenew?: boolean;
  lastEventMs?: number;
}

async function putPlus(userId: string, p: Plus = {}): Promise<void> {
  await as(db, 'service_role', null, (tx) =>
    tx.query(
      `insert into public.plus_subscriptions (user_id, active, step, pending_step, months_paid, step_months, will_renew, last_event_ms, expires_at, store)
       values ($1, $2, $3, $4, $5, $6, $7, $8, now() + interval '30 days', 'APP_STORE')`,
      [userId, p.active ?? true, p.step ?? 1, p.pending ?? null, p.months ?? 0, p.stepMonths ?? [0, 0, 0, 0, 0, 0], p.willRenew ?? true, p.lastEventMs ?? 1],
    ),
  );
}

async function plusRow(userId: string) {
  const { rows } = await db.query<Record<string, unknown>>('select * from public.plus_subscriptions where user_id = $1', [userId]);
  return rows[0] ?? null;
}

describe('plus_subscriptions', () => {
  it('lets people read their own row and nobody else’s', async () => {
    const me = await addUser();
    const other = await addUser();
    await putPlus(me, { months: 2, step: 3 });
    await putPlus(other);
    const mine = await as(db, 'authenticated', me, (tx) => tx.query<{ user_id: string; months_paid: number }>('select user_id, months_paid from public.plus_subscriptions'));
    expect(mine.rows).toEqual([{ user_id: me, months_paid: 2 }]);
    await expect(as(db, 'anon', null, (tx) => tx.query('select * from public.plus_subscriptions'))).rejects.toThrow(/permission denied/);
  });

  it('never lets someone give themselves Plus or a cheaper price', async () => {
    const me = await addUser();
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.plus_subscriptions (user_id, active, step) values ($1, true, 6)`, [me])),
    ).rejects.toThrow(/permission denied/);
    await putPlus(me);
    await expect(as(db, 'authenticated', me, (tx) => tx.query(`update public.plus_subscriptions set step = 6 where user_id = $1`, [me]))).rejects.toThrow(
      /permission denied/,
    );
    await expect(as(db, 'authenticated', me, (tx) => tx.query(`delete from public.plus_subscriptions where user_id = $1`, [me]))).rejects.toThrow(/permission denied/);
    expect((await plusRow(me))?.step).toBe(1);
  });

  it('only takes real steps and six month counts', async () => {
    const me = await addUser();
    await expect(putPlus(me, { step: 7 })).rejects.toThrow(/check/);
    await expect(putPlus(me, { pending: 0 })).rejects.toThrow(/check/);
    await expect(putPlus(me, { months: -1 })).rejects.toThrow(/check/);
    await expect(putPlus(me, { stepMonths: [1, 2, 3] })).rejects.toThrow(/check/);
  });

  it('takes the row the webhook writes, and starts every row at version 0', async () => {
    const me = await addUser();
    const row = rowFromRecord(me, { ...NO_PLUS, active: true, step: 2, monthsPaid: 1, stepMonths: [1, 0, 0, 0, 0, 0], expiresAtMs: Date.UTC(2027, 1, 1) }, Date.now());
    const cols = Object.keys(row);
    await as(db, 'service_role', null, (tx) =>
      tx.query(
        `insert into public.plus_subscriptions (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
        cols.map((c) => row[c]),
      ),
    );
    expect(await plusRow(me)).toMatchObject({ step: 2, months_paid: 1, step_months: [1, 0, 0, 0, 0, 0], version: 0 });
  });

  it('goes when the account does', async () => {
    const me = await addUser();
    await putPlus(me);
    await db.query('delete from auth.users where id = $1', [me]);
    expect(await plusRow(me)).toBeNull();
  });
});

describe('plus_events', () => {
  it('is for the server only, and keeps nothing about the person', async () => {
    const me = await addUser();
    await as(db, 'service_role', null, (tx) => tx.query(`insert into public.plus_events (id, type) values ('evt-1', 'RENEWAL')`));
    await expect(as(db, 'service_role', null, (tx) => tx.query(`insert into public.plus_events (id, type) values ('evt-1', 'RENEWAL')`))).rejects.toThrow(
      /duplicate key/,
    );
    await expect(as(db, 'authenticated', me, (tx) => tx.query('select * from public.plus_events'))).rejects.toThrow(/permission denied/);
    await expect(as(db, 'anon', null, (tx) => tx.query('select * from public.plus_events'))).rejects.toThrow(/permission denied/);
    const { rows } = await db.query<{ column_name: string }>(
      `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'plus_events' order by ordinal_position`,
    );
    expect(rows.map((r) => r.column_name)).toEqual(['id', 'type', 'received_at']);
  });
});

describe('a guest signing in brings their Plus along (claim_guest)', () => {
  const claim = (guest: string, user: string) => as(db, 'service_role', null, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, user]));

  it('moves the guest’s Plus to an account that has none', async () => {
    const guest = await addUser();
    const user = await addUser();
    await putPlus(guest, { months: 2, step: 3, stepMonths: [1, 1, 0, 0, 0, 0] });
    await claim(guest, user);
    expect(await plusRow(user)).toMatchObject({ active: true, step: 3, months_paid: 2, step_months: [1, 1, 0, 0, 0, 0], version: 1 });
    expect(await plusRow(guest)).toBeNull();
  });

  it('gives an account whose Plus ended the guest’s live one, and the larger month count', async () => {
    const guest = await addUser();
    const user = await addUser();
    await putPlus(guest, { active: true, step: 1, months: 1, stepMonths: [1, 0, 0, 0, 0, 0], lastEventMs: 50 });
    await putPlus(user, { active: false, step: 4, months: 4, stepMonths: [1, 1, 1, 1, 0, 0], willRenew: false, lastEventMs: 80 });
    await claim(guest, user);
    const row = await plusRow(user);
    expect(row).toMatchObject({ active: true, step: 1, months_paid: 4, step_months: [1, 1, 1, 1, 0, 0], will_renew: true });
    expect(Number(row?.last_event_ms)).toBe(80);
  });

  it('keeps the account’s live Plus, taking the guest’s months only when there are more', async () => {
    const guest = await addUser();
    const user = await addUser();
    await putPlus(guest, { active: true, step: 2, months: 3, stepMonths: [1, 2, 0, 0, 0, 0] });
    await putPlus(user, { active: true, step: 1, months: 1, stepMonths: [1, 0, 0, 0, 0, 0] });
    await claim(guest, user);
    expect(await plusRow(user)).toMatchObject({ active: true, step: 1, months_paid: 3, step_months: [1, 2, 0, 0, 0, 0] });

    const guest2 = await addUser();
    await putPlus(guest2, { active: true, step: 1, months: 0 });
    await claim(guest2, user);
    expect(await plusRow(user)).toMatchObject({ step: 1, months_paid: 3 });
  });

  it('still brings everything else along when there is no Plus at all', async () => {
    const guest = await addUser();
    const user = await addUser();
    await as(db, 'authenticated', guest, (tx) => tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, 'setup_done', now())`, [guest]));
    await claim(guest, user);
    expect(await plusRow(user)).toBeNull();
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.events where user_id = $1`, [user]);
    expect(rows[0].n).toBe(1);
  });
});

describe('Plus events', () => {
  it('are allowed, and every event the app sends still is', async () => {
    const me = await addUser();
    for (const event of ['plus_viewed', 'plus_declined', 'plus_started', 'plus_price_claimed', 'plus_restored', 'plus_paid', 'plus_cancelled', 'plus_expired']) {
      expect(ANALYTICS_EVENTS).toContain(event);
    }
    for (const event of ANALYTICS_EVENTS) {
      await expect(
        as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event])),
      ).resolves.toBeDefined();
    }
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, 'plus_price_paid', '{}', now())`, [me])),
    ).rejects.toThrow(/events_event_check/);
  });
});
