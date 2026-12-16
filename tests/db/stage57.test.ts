// Stage 57 database changes: invite friends. A private code per account, a
// month of Plus for a friend who opens it in their first 2 weeks, a month for
// the inviter once that friend logs on 3 different days (up to 6), months that
// wait until they're started, no direct table access, and a guest's invite
// coming along when they sign in.

import type { PGlite } from '@electric-sql/pglite';

import { ANALYTICS_EVENTS } from '@core/events.ts';

import { as, freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

const DAY_MS = 86_400_000;

async function user(guest = false): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id, is_anonymous) values ($1, $2)', [id, guest]);
  return id;
}

type Gift = { id: number; reason: 'friend' | 'reward'; days: number; granted_at: string; starts_at: string | null; ends_at: string | null };
type View = {
  code: string | null;
  friends: { joined_at: string; days: number; got_going_at: string | null }[];
  gifts: Gift[];
  invited_at: string | null;
  can_redeem: boolean;
  now: string;
};

const call = async <T>(me: string, sql: string, params: unknown[] = []): Promise<T> =>
  as(db, 'authenticated', me, async (tx) => (await tx.query<{ r: T }>(`select ${sql} as r`, params)).rows[0].r);

const snapshot = (me: string) => call<View>(me, 'public.invite_snapshot()');
const redeem = (me: string, code: string) => call<View>(me, 'public.redeem_invite($1)', [code]);
const start = (me: string, id: number) => call<View>(me, 'public.start_plus_gift($1)', [id]);

/** A meal `daysAgo` days back at `hour` o'clock in Chicago (the app day starts at 2am). */
async function logMeal(userId: string, daysAgo: number, hour = 12) {
  await as(db, 'authenticated', userId, (tx) =>
    tx.query(
      `insert into public.meals (id, user_id, food_name, portion, calories_per_serving, protein_g_per_serving, is_estimate, source, logged_at, timezone)
       values ($1, $2, 'Meal', '1 plate', 500, 30, true, 'search',
               ((date_trunc('day', now() at time zone 'America/Chicago') - make_interval(days => $3) + make_interval(hours => $4)) at time zone 'America/Chicago'),
               'America/Chicago')`,
      [newMealId(), userId, daysAgo, hour],
    ),
  );
}

async function inviterWithCode(): Promise<{ id: string; code: string }> {
  const id = await user();
  const view = await snapshot(id);
  return { id, code: view.code! };
}

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : NaN);

describe('Stage 57: invite codes', () => {
  it('gives every account one private code, and guests none', async () => {
    const me = await user();
    const first = await snapshot(me);
    expect(first.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect((await snapshot(me)).code).toBe(first.code);
    expect(first).toMatchObject({ friends: [], gifts: [], invited_at: null, can_redeem: true });
    expect((await snapshot(await user(true))).code).toBeNull();
  });

  it('is only reached through its functions', async () => {
    const me = await user();
    for (const table of ['invite_codes', 'invites', 'plus_gifts']) {
      await expect(as(db, 'authenticated', me, (tx) => tx.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    }
    await expect(as(db, 'anon', null, (tx) => tx.query('select public.invite_snapshot()'))).rejects.toThrow(/permission denied/);
    await expect(as(db, 'authenticated', me, (tx) => tx.query('select public.invite_check($1)', [me]))).rejects.toThrow(/permission denied/);
  });
});

describe('Stage 57: opening a friend’s code', () => {
  it('starts a month of Plus right away, and the inviter sees the friend join', async () => {
    const inviter = await inviterWithCode();
    const friend = await user(true);
    const view = await redeem(friend, ` ${inviter.code.toLowerCase().slice(0, 3)}-${inviter.code.slice(3).toLowerCase()} `);
    expect(view.invited_at).not.toBeNull();
    expect(view.can_redeem).toBe(false);
    expect(view.gifts).toHaveLength(1);
    const gift = view.gifts[0];
    expect(gift).toMatchObject({ reason: 'friend', days: 30 });
    expect(ms(gift.ends_at) - ms(gift.starts_at)).toBe(30 * DAY_MS);
    expect(Math.abs(ms(gift.starts_at) - ms(view.now))).toBeLessThan(1000);

    const mine = await snapshot(inviter.id);
    expect(mine.friends).toEqual([expect.objectContaining({ days: 0, got_going_at: null })]);
    expect(mine.gifts).toEqual([]);
    // Opening the same code again changes nothing.
    expect((await redeem(friend, inviter.code)).gifts).toHaveLength(1);
  });

  it('turns away a wrong code, your own code, a second code, each other’s codes and an older account', async () => {
    const a = await inviterWithCode();
    const b = await inviterWithCode();
    await expect(redeem(a.id, 'ZZZZZ2')).rejects.toThrow(/invite_not_found/);
    await expect(redeem(a.id, '')).rejects.toThrow(/invite_not_found/);
    await expect(redeem(a.id, a.code)).rejects.toThrow(/own_code/);
    await redeem(a.id, b.code);
    const c = await inviterWithCode();
    await expect(redeem(a.id, c.code)).rejects.toThrow(/already_redeemed/);
    await expect(redeem(b.id, a.code)).rejects.toThrow(/not_allowed/);

    const old = await user();
    await logMeal(old, 15);
    expect((await snapshot(old)).can_redeem).toBe(false);
    await expect(redeem(old, c.code)).rejects.toThrow(/too_late/);
    const recent = await user();
    await logMeal(recent, 13);
    expect((await snapshot(recent)).can_redeem).toBe(true);
    await expect(redeem(recent, c.code)).resolves.toMatchObject({ can_redeem: false });
  });
});

describe('Stage 57: a friend who gets going', () => {
  it('earns the inviter a month after meals on 3 different days, once', async () => {
    const inviter = await inviterWithCode();
    const friend = await user();
    await redeem(friend, inviter.code);
    await logMeal(friend, 2);
    await logMeal(friend, 2, 19);
    // 1am belongs to the day before (the app day starts at 2am).
    await logMeal(friend, 0, 1);
    let mine = await snapshot(inviter.id);
    expect(mine.friends[0]).toMatchObject({ days: 2, got_going_at: null });
    expect(mine.gifts).toEqual([]);

    await logMeal(friend, 0, 12);
    mine = await snapshot(inviter.id);
    expect(mine.friends[0]).toMatchObject({ days: 3 });
    expect(mine.friends[0].got_going_at).not.toBeNull();
    expect(mine.gifts).toEqual([expect.objectContaining({ reason: 'reward', days: 30, starts_at: null, ends_at: null })]);
    const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.events where user_id = $1 and event = 'invite_got_going'`, [inviter.id]);
    expect(rows[0].n).toBe(1);

    await logMeal(friend, 0, 15);
    expect((await snapshot(inviter.id)).gifts).toHaveLength(1);
    // The friend's own month is unchanged.
    expect((await snapshot(friend)).gifts.map((g) => g.reason)).toEqual(['friend']);
  });

  it('counts days already logged when the code is opened', async () => {
    const inviter = await inviterWithCode();
    const friend = await user();
    for (const d of [3, 2, 1]) await logMeal(friend, d);
    await redeem(friend, inviter.code);
    expect((await snapshot(inviter.id)).gifts).toHaveLength(1);
  });

  it('gives up to 6 months in all', async () => {
    const inviter = await inviterWithCode();
    for (let i = 0; i < 7; i += 1) {
      const friend = await user();
      for (const d of [3, 2, 1]) await logMeal(friend, d);
      await redeem(friend, inviter.code);
    }
    const mine = await snapshot(inviter.id);
    expect(mine.friends).toHaveLength(7);
    expect(mine.friends.every((f) => f.got_going_at !== null && f.days === 3)).toBe(true);
    expect(mine.gifts).toHaveLength(6);
  });

  it('keeps the inviter’s month when the friend’s account goes', async () => {
    const inviter = await inviterWithCode();
    const friend = await user();
    for (const d of [3, 2, 1]) await logMeal(friend, d);
    await redeem(friend, inviter.code);
    await db.query('delete from auth.users where id = $1', [friend]);
    const mine = await snapshot(inviter.id);
    expect(mine.friends).toEqual([]);
    expect(mine.gifts).toHaveLength(1);
  });
});

describe('Stage 57: months that wait', () => {
  it('start when started, one after another, and only for their owner', async () => {
    const inviter = await inviterWithCode();
    for (let i = 0; i < 2; i += 1) {
      const friend = await user();
      for (const d of [3, 2, 1]) await logMeal(friend, d);
      await redeem(friend, inviter.code);
    }
    const [first, second] = (await snapshot(inviter.id)).gifts;
    await expect(start(await user(), first.id)).rejects.toThrow(/gift_not_found/);

    let view = await start(inviter.id, first.id);
    const one = view.gifts.find((g) => g.id === first.id)!;
    expect(Math.abs(ms(one.starts_at) - ms(view.now))).toBeLessThan(1000);
    expect(ms(one.ends_at) - ms(one.starts_at)).toBe(30 * DAY_MS);
    // Starting it again changes nothing.
    expect((await start(inviter.id, first.id)).gifts.find((g) => g.id === first.id)).toEqual(one);

    view = await start(inviter.id, second.id);
    const two = view.gifts.find((g) => g.id === second.id)!;
    expect(ms(two.starts_at)).toBe(ms(one.ends_at));
    expect(ms(two.ends_at) - ms(two.starts_at)).toBe(30 * DAY_MS);
  });

  it('can be read by the server', async () => {
    const inviter = await inviterWithCode();
    const friend = await user();
    await redeem(friend, inviter.code);
    const { rows } = await as(db, 'service_role', null, (tx) =>
      tx.query<{ n: number }>('select count(*)::int as n from public.plus_gifts where user_id = $1 and starts_at <= now() and ends_at > now()', [friend]),
    );
    expect(rows[0].n).toBe(1);
  });
});

describe('Stage 57: a guest signing in (claim_guest)', () => {
  const claim = (guest: string, account: string) => as(db, 'service_role', null, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, account]));

  it('brings the friend’s code and its month along, and the guest’s days count', async () => {
    const inviter = await inviterWithCode();
    const guest = await user(true);
    const account = await user();
    await redeem(guest, inviter.code);
    await logMeal(guest, 2);
    await logMeal(account, 1);
    await logMeal(account, 0);
    expect((await snapshot(inviter.id)).gifts).toHaveLength(0);
    await claim(guest, account);
    const mine = await snapshot(account);
    expect(mine.invited_at).not.toBeNull();
    expect(mine.gifts).toEqual([expect.objectContaining({ reason: 'friend' })]);
    const theirs = await snapshot(inviter.id);
    expect(theirs.friends).toEqual([expect.objectContaining({ days: 3 })]);
    expect(theirs.gifts).toHaveLength(1);
  });

  it('keeps the account’s own code opened, not the guest’s', async () => {
    const a = await inviterWithCode();
    const b = await inviterWithCode();
    const guest = await user(true);
    const account = await user();
    await redeem(guest, a.code);
    await redeem(account, b.code);
    await claim(guest, account);
    expect((await snapshot(b.id)).friends).toHaveLength(1);
    expect((await snapshot(account)).gifts).toHaveLength(1);
  });
});

describe('the invite events', () => {
  it('are allowed, and every event the app sends still is', async () => {
    const me = await user();
    const insert = (event: string) =>
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, $2, '{}', now())`, [me, event]));
    for (const event of ['invite_opened', 'invite_shared', 'invite_redeemed', 'invite_got_going', 'plus_gift_started']) expect(ANALYTICS_EVENTS).toContain(event);
    for (const event of ANALYTICS_EVENTS) await expect(insert(event)).resolves.toBeDefined();
    await expect(insert('invite_bought')).rejects.toThrow(/events_event_check/);
  });
});
