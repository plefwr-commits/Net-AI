// Stage 2 database changes: target weight and pace, the check-in kind, the
// coach_shown table and the new events.

import type { PGlite, Transaction } from '@electric-sql/pglite';

import { as, freshDb, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

/** A user with a 165 cm, 70 kg profile. BMI 18.5 is 50.4 kg; BMI 30 is 81.7 kg. */
async function userWithProfile(goal: 'lose' | 'maintain' | 'gain', pregnant = false): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id) values ($1)', [id]);
  await as(db, 'authenticated', id, (tx) =>
    tx.query(
      `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding)
       values ($1, $2, 'female', '1990-05-05', 165, 70, $3)`,
      [id, goal, pregnant],
    ),
  );
  return id;
}

const setTarget = (tx: Transaction, id: string, kg: number | null) =>
  tx.query('update public.profiles set target_weight_kg = $2 where id = $1', [id, kg]);

describe('profiles: pace', () => {
  it('defaults to steady, with the card not dismissed and no target', async () => {
    const id = await userWithProfile('lose');
    const { rows } = await db.query<{ pace: string; pace_card_dismissed: boolean; target_weight_kg: string | null }>(
      'select pace, pace_card_dismissed, target_weight_kg from public.profiles where id = $1',
      [id],
    );
    expect(rows[0]).toEqual({ pace: 'steady', pace_card_dismissed: false, target_weight_kg: null });
  });

  it('only accepts relaxed, steady or fast', async () => {
    const id = await userWithProfile('lose');
    await as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set pace = 'fast' where id = $1`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set pace = 'turbo' where id = $1`, [id])),
    ).rejects.toThrow(/pace_check/);
  });
});

describe('profiles: target weight limits', () => {
  it('Lose: below current weight and BMI 18.5 or higher', async () => {
    const id = await userWithProfile('lose');
    await as(db, 'authenticated', id, (tx) => setTarget(tx, id, 60));
    await as(db, 'authenticated', id, (tx) => setTarget(tx, id, 50.4));
    await expect(as(db, 'authenticated', id, (tx) => setTarget(tx, id, 50.3))).rejects.toThrow(/target_weight_valid/);
    await expect(as(db, 'authenticated', id, (tx) => setTarget(tx, id, 70))).rejects.toThrow(/target_weight_valid/);
    await expect(as(db, 'authenticated', id, (tx) => setTarget(tx, id, 74))).rejects.toThrow(/target_weight_valid/);
  });

  it('Gain: above current weight and BMI 30 or lower', async () => {
    const id = await userWithProfile('gain');
    await as(db, 'authenticated', id, (tx) => setTarget(tx, id, 75));
    await as(db, 'authenticated', id, (tx) => setTarget(tx, id, 81.6));
    await expect(as(db, 'authenticated', id, (tx) => setTarget(tx, id, 81.7))).rejects.toThrow(/target_weight_valid/);
    await expect(as(db, 'authenticated', id, (tx) => setTarget(tx, id, 69))).rejects.toThrow(/target_weight_valid/);
  });

  it('never for Maintain, or while pregnant or breastfeeding', async () => {
    const maintain = await userWithProfile('maintain');
    await expect(as(db, 'authenticated', maintain, (tx) => setTarget(tx, maintain, 65))).rejects.toThrow(/target_weight_valid/);
    const pregnantGain = await userWithProfile('gain', true);
    await expect(as(db, 'authenticated', pregnantGain, (tx) => setTarget(tx, pregnantGain, 75))).rejects.toThrow(
      /target_weight_valid/,
    );
  });

  it('target reached: the weight save must also switch to Maintain and clear the target', async () => {
    const id = await userWithProfile('lose');
    await as(db, 'authenticated', id, (tx) => setTarget(tx, id, 65));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query('update public.profiles set weight_kg = 64.8 where id = $1', [id])),
    ).rejects.toThrow(/target_weight_valid/);
    await as(db, 'authenticated', id, (tx) =>
      tx.query(`update public.profiles set weight_kg = 64.8, goal = 'maintain', target_weight_kg = null where id = $1`, [id]),
    );
    const { rows } = await db.query<{ goal: string }>('select goal from public.profiles where id = $1', [id]);
    expect(rows[0].goal).toBe('maintain');
  });
});

describe('moments_seen: check-in', () => {
  it('accepts the checkin kind', async () => {
    const id = await userWithProfile('maintain');
    await as(db, 'authenticated', id, (tx) =>
      tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'checkin', '2026-11-30')`, [id]),
    );
    await expect(
      as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'checkin', '2026-11-30')`, [id]),
      ),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe('coach_shown', () => {
  it('keeps one line per app day, of a known template, for your own user only', async () => {
    const me = await userWithProfile('maintain');
    const other = await userWithProfile('maintain');
    const insert = (tx: Transaction, user: string, date: string, key: string) =>
      tx.query('insert into public.coach_shown (user_id, date, template_key) values ($1, $2, $3)', [user, date, key]);

    await as(db, 'authenticated', me, (tx) => insert(tx, me, '2026-11-30', 'protein_days'));
    await expect(as(db, 'authenticated', me, (tx) => insert(tx, me, '2026-11-30', 'swaps'))).rejects.toThrow(/duplicate key/);
    await expect(as(db, 'authenticated', me, (tx) => insert(tx, me, '2026-12-01', 'calorie_streak'))).rejects.toThrow(
      /template_key/,
    );
    await expect(as(db, 'authenticated', me, (tx) => insert(tx, other, '2026-12-01', 'swaps'))).rejects.toThrow(
      /row-level security/,
    );
    const theirs = await as(db, 'authenticated', other, (tx) => tx.query('select * from public.coach_shown where user_id = $1', [me]));
    expect(theirs.rows).toHaveLength(0);
  });
});

describe('events: Stage 2 names', () => {
  it('accepts the new events', async () => {
    const id = await userWithProfile('lose');
    for (const event of ['pace_set', 'pace_changed', 'checkin_shown', 'coach_line_shown', 'reminder_slot_detected']) {
      await as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, $2, now())`, [id, event]),
      );
    }
  });
});
