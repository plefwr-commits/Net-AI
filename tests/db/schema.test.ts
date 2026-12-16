import type { PGlite, Transaction } from '@electric-sql/pglite';

import { GUEST_AI_ACTIONS_TOTAL, USER_AI_ACTIONS_PER_DAY } from '@core/aiLimits.ts';
import { as, freshDb, newMealId, newUserId } from './pg.ts';

let db: PGlite;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

async function addUser(isAnonymous = false): Promise<string> {
  const id = newUserId();
  await db.query('insert into auth.users (id, is_anonymous) values ($1, $2)', [id, isAnonymous]);
  return id;
}

/** Inserts a profile as the user. `birthSql` is a SQL date expression. */
function insertProfile(
  tx: Transaction,
  id: string,
  over: { goal?: string; sex?: string; birthSql?: string; pregnant?: boolean; burnShare?: number } = {},
) {
  return tx.query(
    `insert into public.profiles (id, goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding${
      over.burnShare === undefined ? '' : ', burn_share'
    })
     values ($1, $2, $3, ${over.birthSql ?? `date '1990-05-05'`}, 165, 70, $4${over.burnShare === undefined ? '' : ', $5'})`,
    [id, over.goal ?? 'lose', over.sex ?? 'female', over.pregnant ?? false, ...(over.burnShare === undefined ? [] : [over.burnShare])],
  );
}

function insertMeal(
  tx: Transaction,
  userId: string,
  over: Partial<{ id: string; servings: number; kcal: number; protein: number; source: string; swapId: string | null; swapOption: number | null; timezone: string; proteinAtLog: number }> = {},
) {
  const id = over.id ?? newMealId();
  return tx
    .query(
      `insert into public.meals (id, user_id, food_name, portion, servings, calories_per_serving, protein_g_per_serving,
         protein_g_at_log, is_estimate, source, swap_id, swap_option, logged_at, timezone)
       values ($1, $2, 'Chicken bowl', '1 bowl (350 g)', $3, $4, $5, $6, true, $7, $8, $9, now(), $10)`,
      [
        id,
        userId,
        over.servings ?? 1,
        over.kcal ?? 520,
        over.protein ?? 40,
        over.proteinAtLog ?? 999,
        over.source ?? 'photo',
        over.swapId ?? null,
        over.swapOption ?? null,
        over.timezone ?? 'America/Chicago',
      ],
    )
    .then(() => id);
}

async function createSwap(userId: string): Promise<string> {
  const { rows } = await as(db, 'service_role', null, (tx) =>
    tx.query<{ id: string }>(
      `insert into public.swaps (user_id, craving, original, options)
       values ($1, 'Oreo Blizzard', '{"name": "Oreo Blizzard"}', '[{}, {}, {}]') returning id`,
      [userId],
    ),
  );
  return rows[0].id;
}

describe('profiles', () => {
  it('accepts an adult and fills the defaults', async () => {
    const id = await addUser();
    await as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { birthSql: `(current_date - interval '18 years')::date` }));
    const { rows } = await db.query<{ burn_share: number; unit_preference: string; reminder_enabled: boolean }>(
      'select burn_share, unit_preference, reminder_enabled from public.profiles where id = $1',
      [id],
    );
    expect(rows[0]).toEqual({ burn_share: 50, unit_preference: 'imperial', reminder_enabled: true });
  });

  it('rejects anyone under 18, even if the app check was skipped', async () => {
    const id = await addUser();
    await expect(
      as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { birthSql: `((current_date - interval '18 years') + interval '2 days')::date` })),
    ).rejects.toThrow(/under_18/);
  });

  it('rejects Lose while pregnant or breastfeeding, and pregnancy for Male', async () => {
    const id = await addUser();
    await expect(as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { goal: 'lose', pregnant: true }))).rejects.toThrow(
      /lose_not_while_pregnant/,
    );
    await expect(
      as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { goal: 'gain', sex: 'male', pregnant: true })),
    ).rejects.toThrow(/pregnancy_not_for_male/);
    await as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { goal: 'maintain', pregnant: true }));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`update public.profiles set goal = 'lose' where id = $1`, [id])),
    ).rejects.toThrow(/lose_not_while_pregnant/);
  });

  it('keeps burn_share between 0 and 100', async () => {
    const id = await addUser();
    await expect(as(db, 'authenticated', id, (tx) => insertProfile(tx, id, { burnShare: 101 }))).rejects.toThrow();
  });

  it("can't create or read someone else's profile", async () => {
    const me = await addUser();
    const other = await addUser();
    await expect(as(db, 'authenticated', me, (tx) => insertProfile(tx, other))).rejects.toThrow(/row-level security/);
    await as(db, 'authenticated', other, (tx) => insertProfile(tx, other));
    const { rows } = await as(db, 'authenticated', me, (tx) => tx.query('select id from public.profiles where id = $1', [other]));
    expect(rows).toHaveLength(0);
  });
});

describe('meals', () => {
  it('computes totals and protein at log on the server', async () => {
    const id = await addUser();
    const mealId = await as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { servings: 1.5, kcal: 333, protein: 41, proteinAtLog: 999 }));
    const { rows } = await db.query<{ calories: number; protein_g: string; protein_g_at_log: string }>(
      'select calories, protein_g, protein_g_at_log from public.meals where id = $1',
      [mealId],
    );
    expect(rows[0]).toEqual({ calories: 500, protein_g: '61.5', protein_g_at_log: '61.5' });
  });

  it('editing the portion changes protein now, never protein at log', async () => {
    const id = await addUser();
    const mealId = await as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { protein: 30 }));
    await as(db, 'authenticated', id, (tx) => tx.query('update public.meals set servings = 2 where id = $1', [mealId]));
    const { rows } = await db.query<{ protein_g: string; protein_g_at_log: string; calories: number }>(
      'select protein_g, protein_g_at_log, calories from public.meals where id = $1',
      [mealId],
    );
    expect(rows[0]).toEqual({ protein_g: '60.0', protein_g_at_log: '30.0', calories: 1040 });
  });

  it('only lets the app edit the portion', async () => {
    const id = await addUser();
    const mealId = await as(db, 'authenticated', id, (tx) => insertMeal(tx, id));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query('update public.meals set calories_per_serving = 1 where id = $1', [mealId])),
    ).rejects.toThrow(/permission denied/);
  });

  it("can't read, edit or delete someone else's meals", async () => {
    const owner = await addUser();
    const other = await addUser();
    const mealId = await as(db, 'authenticated', owner, (tx) => insertMeal(tx, owner));
    const seen = await as(db, 'authenticated', other, (tx) => tx.query('select id from public.meals where id = $1', [mealId]));
    expect(seen.rows).toHaveLength(0);
    const del = await as(db, 'authenticated', other, (tx) => tx.query('delete from public.meals where id = $1', [mealId]));
    expect(del.affectedRows).toBe(0);
    await expect(as(db, 'authenticated', other, (tx) => insertMeal(tx, owner))).rejects.toThrow(/row-level security/);
  });

  it('a retried save with the same id never duplicates', async () => {
    const id = await addUser();
    const mealId = newMealId();
    await as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { id: mealId }));
    await expect(as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { id: mealId }))).rejects.toThrow(/duplicate key/);
    const { rows } = await db.query('select id from public.meals where id = $1', [mealId]);
    expect(rows).toHaveLength(1);
  });

  it('rejects an unknown timezone and swap fields on non-swap meals', async () => {
    const id = await addUser();
    await expect(as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { timezone: 'Mars/Olympus' }))).rejects.toThrow(/time zone/);
    await expect(as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { source: 'search', swapOption: 1 }))).rejects.toThrow(
      /swap_fields_only_for_swaps/,
    );
  });
});

describe('swaps', () => {
  it('logging a card marks the swap chosen; deleting that meal un-chooses it', async () => {
    const id = await addUser();
    const swapId = await createSwap(id);
    const mealId = await as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { source: 'swap', swapId, swapOption: 2 }));
    const count = async () =>
      (await db.query<{ n: number }>('select count(*)::int as n from public.swaps where user_id = $1 and meal_id is not null', [id])).rows[0].n;
    expect(await count()).toBe(1);
    const { rows } = await db.query<{ chosen_option: number }>('select chosen_option from public.swaps where id = $1', [swapId]);
    expect(rows[0].chosen_option).toBe(2);

    await as(db, 'authenticated', id, (tx) => tx.query('delete from public.meals where id = $1', [mealId]));
    expect(await count()).toBe(0);
  });

  it('"Just log the original" does not count as a swap made', async () => {
    const id = await addUser();
    const swapId = await createSwap(id);
    await as(db, 'authenticated', id, (tx) => insertMeal(tx, id, { source: 'swap', swapId, swapOption: null }));
    const { rows } = await db.query<{ meal_id: string | null }>('select meal_id from public.swaps where id = $1', [swapId]);
    expect(rows[0].meal_id).toBeNull();
  });

  it("can't log against someone else's swap", async () => {
    const owner = await addUser();
    const other = await addUser();
    const swapId = await createSwap(owner);
    await expect(as(db, 'authenticated', other, (tx) => insertMeal(tx, other, { source: 'swap', swapId, swapOption: 0 }))).rejects.toThrow(
      /row-level security/,
    );
  });

  it('caches each card recipe on the swap, from the Edge Functions only', async () => {
    const id = await addUser();
    const swapId = await createSwap(id);
    const cache = (tx: Transaction, option: number, recipe: object) =>
      tx.query('select public.cache_swap_recipe($1, $2, $3)', [swapId, option, JSON.stringify(recipe)]);
    await as(db, 'service_role', null, (tx) => cache(tx, 1, { ingredients: ['a'], steps: ['b'] }));
    await as(db, 'service_role', null, (tx) => cache(tx, 0, { ingredients: ['c'], steps: ['d'] }));
    await as(db, 'service_role', null, (tx) => cache(tx, 3, { ingredients: ['x'], steps: ['y'] })); // no such card
    const { rows } = await db.query<{ recipes: Record<string, unknown> }>('select recipes from public.swaps where id = $1', [swapId]);
    expect(rows[0].recipes).toEqual({ '0': { ingredients: ['c'], steps: ['d'] }, '1': { ingredients: ['a'], steps: ['b'] } });

    await expect(as(db, 'authenticated', id, (tx) => cache(tx, 2, { ingredients: [], steps: [] }))).rejects.toThrow(/permission denied/);
  });
});

describe('AI usage in SQL', () => {
  const reserve = (tx: Transaction, user: string, date: string, scope: string, limit: number) =>
    tx.query<{ ok: boolean }>('select public.reserve_ai_action($1, $2, $3, $4) as ok', [user, date, scope, limit]).then((r) => r.rows[0].ok);

  it('holds guests to 3 total, across days', async () => {
    const guest = await addUser(true);
    const results: boolean[] = [];
    for (const date of ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']) {
      results.push(await as(db, 'service_role', null, (tx) => reserve(tx, guest, date, 'guest_lifetime', GUEST_AI_ACTIONS_TOTAL)));
    }
    expect(results).toEqual([true, true, true, false]);
  });

  it('holds signed-in users to 40 a day, and release gives one back', async () => {
    const user = await addUser();
    for (let i = 0; i < USER_AI_ACTIONS_PER_DAY; i++) {
      expect(await as(db, 'service_role', null, (tx) => reserve(tx, user, '2026-11-30', 'user_daily', USER_AI_ACTIONS_PER_DAY))).toBe(true);
    }
    expect(await as(db, 'service_role', null, (tx) => reserve(tx, user, '2026-11-30', 'user_daily', USER_AI_ACTIONS_PER_DAY))).toBe(false);
    await as(db, 'service_role', null, (tx) => tx.query('select public.release_ai_action($1, $2)', [user, '2026-11-30']));
    expect(await as(db, 'service_role', null, (tx) => reserve(tx, user, '2026-11-30', 'user_daily', USER_AI_ACTIONS_PER_DAY))).toBe(true);
    expect(await as(db, 'service_role', null, (tx) => reserve(tx, user, '2026-12-01', 'user_daily', USER_AI_ACTIONS_PER_DAY))).toBe(true);
  });

  it('is out of reach of the app', async () => {
    const user = await addUser();
    await expect(as(db, 'authenticated', user, (tx) => reserve(tx, user, '2026-11-30', 'user_daily', 1000))).rejects.toThrow(
      /permission denied/,
    );
    await expect(as(db, 'authenticated', user, (tx) => tx.query('select * from public.ai_usage'))).rejects.toThrow(/permission denied/);
  });
});

describe('milestones, moments and events', () => {
  it('only knows the agreed, non-calorie milestone keys', async () => {
    const id = await addUser();
    await as(db, 'authenticated', id, (tx) => tx.query(`insert into public.milestones (user_id, milestone_key) values ($1, 'first_meal')`, [id]));
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`insert into public.milestones (user_id, milestone_key) values ($1, 'under_max_week')`, [id])),
    ).rejects.toThrow(/milestone_key/);
    await expect(
      as(db, 'authenticated', id, (tx) => tx.query(`insert into public.milestones (user_id, milestone_key) values ($1, 'first_meal')`, [id])),
    ).rejects.toThrow(/duplicate key/);
  });

  it('keys the recap by its Monday', async () => {
    const id = await addUser();
    await expect(
      as(db, 'authenticated', id, (tx) =>
        tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'weekly_recap', '2026-11-29')`, [id]),
      ),
    ).rejects.toThrow(/recap_keyed_by_monday/);
    await as(db, 'authenticated', id, (tx) =>
      tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'weekly_recap', '2026-11-23')`, [id]),
    );
  });

  it('lets a blocked under-18 visitor leave one anonymous event and nothing else', async () => {
    await as(db, 'anon', null, (tx) =>
      tx.query(`insert into public.events (user_id, event, props, occurred_at) values (null, 'setup_blocked_age', '{}', now())`),
    );
    await expect(
      as(db, 'anon', null, (tx) =>
        tx.query(`insert into public.events (user_id, event, props, occurred_at) values (null, 'setup_blocked_age', '{"age": 16}', now())`),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      as(db, 'anon', null, (tx) => tx.query(`insert into public.events (user_id, event, occurred_at) values (null, 'meal_logged', now())`)),
    ).rejects.toThrow(/row-level security/);
    await expect(as(db, 'anon', null, (tx) => tx.query('select * from public.events'))).rejects.toThrow(/permission denied/);
  });

  it('lets users write only their own, known events', async () => {
    const me = await addUser();
    const other = await addUser();
    await as(db, 'authenticated', me, (tx) =>
      tx.query(`insert into public.events (user_id, event, props, occurred_at) values ($1, 'meal_logged', '{"source": "photo"}', now())`, [me]),
    );
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, 'meal_logged', now())`, [other])),
    ).rejects.toThrow(/row-level security/);
    await expect(
      as(db, 'authenticated', me, (tx) => tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, 'made_up', now())`, [me])),
    ).rejects.toThrow(/events_event_check/);
  });
});

describe('Delete account', () => {
  it('removes every row for that user, in every table', async () => {
    const id = await addUser();
    const keep = await addUser();
    for (const user of [id, keep]) {
      await as(db, 'authenticated', user, (tx) => insertProfile(tx, user));
      const swapId = await createSwap(user);
      await as(db, 'authenticated', user, async (tx) => {
        await insertMeal(tx, user);
        await insertMeal(tx, user, { source: 'swap', swapId, swapOption: 0 });
        await tx.query(`insert into public.milestones (user_id, milestone_key) values ($1, 'first_meal')`, [user]);
        await tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'protein_win', '2026-11-30')`, [user]);
        await tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, 'setup_done', now())`, [user]);
        await tx.query(`insert into public.coach_shown (user_id, date, template_key) values ($1, '2026-11-30', 'swaps')`, [user]);
      });
      // Stage 30: in a crew, with a day shared.
      await as(db, 'authenticated', user, async (tx) => {
        await tx.query(`select public.create_crew('Crew', 'Me')`);
        await tx.query(`select public.push_crew_status('{"logged": true}'::jsonb)`);
      });
      await as(db, 'service_role', null, async (tx) => {
        await tx.query(`select public.reserve_ai_action($1, '2026-11-30', 'user_daily', 40)`, [user]);
        await tx.query(`insert into public.streak_freezes (user_id, week_start, used_on) values ($1, '2026-11-23', '2026-11-25')`, [user]);
        // Stage 50: on Plus.
        await tx.query(`insert into public.plus_subscriptions (user_id, active, step, months_paid) values ($1, true, 2, 1)`, [user]);
        await tx.query(
          `insert into public.workouts (user_id, date, activity, duration_min, burn_low, burn_high, burn_logged)
           values ($1, '2026-11-30', 'run', 30, 250, 370, 310)`,
          [user],
        );
      });
    }
    // Stage 57: each has an invite code and a month from the other.
    await as(db, 'service_role', null, async (tx) => {
      await tx.query(`insert into public.invite_codes (user_id, code) values ($1, 'DELAAA'), ($2, 'KEEPBB')`, [id, keep]);
      await tx.query(
        `insert into public.plus_gifts (user_id, reason, friend_id) values ($1, 'reward', $2), ($2, 'reward', $1)`,
        [id, keep],
      );
    });

    const { rows: tables } = await db.query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
        where table_schema = 'public' and column_name in ('user_id', 'id') and table_name <> 'foods'
          and (column_name = 'user_id' or table_name = 'profiles')`,
    );
    const countFor = async (user: string) => {
      let total = 0;
      for (const t of tables) {
        const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.${t.table_name} where ${t.column_name} = $1`, [user]);
        total += rows[0].n;
      }
      return total;
    };

    expect(tables.map((t) => t.table_name).sort()).toEqual([
      'ai_usage', 'coach_shown', 'cookbook', 'cookbook_cooks', 'crew_members', 'crew_status', 'events', 'food_image_usage', 'invite_codes', 'meals', 'milestones', 'moments_seen', 'plus_gifts', 'plus_subscriptions', 'profiles', 'streak_freezes', 'swaps', 'workouts',
    ]);
    expect(await countFor(id)).toBeGreaterThan(0);
    await db.query('delete from auth.users where id = $1', [id]);
    expect(await countFor(id)).toBe(0);
    expect(await countFor(keep)).toBeGreaterThan(0);
  });
});

describe('Guest signs in to an existing account (claim_guest)', () => {
  async function seedGuest(guest: string) {
    await as(db, 'authenticated', guest, (tx) => insertProfile(tx, guest, { goal: 'gain' }));
    const swapId = await createSwap(guest);
    const mealIds = await as(db, 'authenticated', guest, async (tx) => {
      const plain = await insertMeal(tx, guest, { kcal: 300 });
      const swapMeal = await insertMeal(tx, guest, { source: 'swap', swapId, swapOption: 1, kcal: 420, protein: 48 });
      await tx.query(`insert into public.milestones (user_id, milestone_key, shown_at) values ($1, 'first_meal', '2026-11-29T12:00:00Z')`, [guest]);
      await tx.query(`insert into public.milestones (user_id, milestone_key) values ($1, 'first_swap')`, [guest]);
      await tx.query(`insert into public.moments_seen (user_id, kind, period_key) values ($1, 'protein_win', '2026-11-30')`, [guest]);
      await tx.query(`insert into public.events (user_id, event, occurred_at) values ($1, 'setup_done', now())`, [guest]);
      await tx.query(`insert into public.coach_shown (user_id, date, template_key) values ($1, '2026-11-30', 'swaps')`, [guest]);
      return { plain, swapMeal };
    });
    await as(db, 'service_role', null, async (tx) => {
      for (let i = 0; i < 2; i++) await tx.query(`select public.reserve_ai_action($1, '2026-11-30', 'guest_lifetime', 3)`, [guest]);
      await tx.query(`insert into public.streak_freezes (user_id, week_start, used_on) values ($1, '2026-11-23', '2026-11-25')`, [guest]);
    });
    return { swapId, ...mealIds };
  }

  const claim = (guest: string, user: string) =>
    as(db, 'service_role', null, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, user]));

  it('moves the guest rows, keeps what the account already has, and adds up AI use', async () => {
    const guest = await addUser(true);
    const user = await addUser();
    const { swapId, plain, swapMeal } = await seedGuest(guest);
    await as(db, 'authenticated', user, async (tx) => {
      await insertProfile(tx, user, { goal: 'lose' });
      await tx.query(`insert into public.milestones (user_id, milestone_key, shown_at) values ($1, 'first_meal', '2026-01-01T12:00:00Z')`, [user]);
    });
    await as(db, 'service_role', null, async (tx) => {
      for (let i = 0; i < 5; i++) await tx.query(`select public.reserve_ai_action($1, '2026-11-30', 'user_daily', 40)`, [user]);
    });

    await claim(guest, user);

    const one = async <T,>(sql: string, params: unknown[]) => (await db.query<T>(sql, params)).rows;
    expect(await one<{ goal: string }>('select goal from public.profiles where id = $1', [user])).toEqual([{ goal: 'lose' }]);
    const meals = await one<{ id: string; protein_g_at_log: string; swap_id: string | null }>(
      'select id, protein_g_at_log, swap_id from public.meals where user_id = $1 order by calories_per_serving',
      [user],
    );
    expect(meals.map((m) => m.id)).toEqual([plain, swapMeal]);
    expect(meals[1]).toMatchObject({ swap_id: swapId, protein_g_at_log: '48.0' }); // moving never touches protein at log
    expect(await one('select user_id, meal_id, chosen_option from public.swaps where id = $1', [swapId])).toEqual([
      { user_id: user, meal_id: swapMeal, chosen_option: 1 },
    ]);
    const milestones = await one<{ milestone_key: string; shown_at: Date }>(
      'select milestone_key, shown_at from public.milestones where user_id = $1 order by milestone_key',
      [user],
    );
    expect(milestones.map((m) => m.milestone_key)).toEqual(['first_meal', 'first_swap']);
    expect(milestones[0].shown_at.toISOString()).toBe('2026-01-01T12:00:00.000Z'); // the account's own, never shown twice
    expect(await one('select count from public.ai_usage where user_id = $1', [user])).toEqual([{ count: 7 }]);
    for (const table of ['moments_seen', 'streak_freezes', 'coach_shown', 'events']) {
      const rows = await one<{ n: number }>(`select count(*)::int as n from public.${table} where user_id = $1`, [user]);
      expect([table, rows[0].n]).toEqual([table, 1]);
    }

    // Deleting the guest user afterwards removes nothing the account now owns.
    await db.query('delete from auth.users where id = $1', [guest]);
    expect(await one<{ n: number }>('select count(*)::int as n from public.meals where user_id = $1', [user])).toEqual([{ n: 2 }]);
    expect(await one<{ n: number }>('select count(*)::int as n from public.profiles where id = $1', [guest])).toEqual([{ n: 0 }]);
  });

  it("uses the guest's profile only when the account has none", async () => {
    const guest = await addUser(true);
    const user = await addUser();
    await seedGuest(guest);
    await claim(guest, user);
    const { rows } = await db.query<{ goal: string; weight_kg: string }>('select goal, weight_kg from public.profiles where id = $1', [user]);
    expect(rows).toEqual([{ goal: 'gain', weight_kg: '70.0' }]);
  });

  it('is out of reach of the app, and refuses to merge a user into itself', async () => {
    const guest = await addUser(true);
    const user = await addUser();
    await expect(as(db, 'authenticated', user, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, user]))).rejects.toThrow(
      /permission denied/,
    );
    await expect(claim(user, user)).rejects.toThrow(/same user/);
  });
});

describe('food search (USDA foods)', () => {
  const searchAs = async (q: string) => {
    const user = await addUser();
    const { rows } = await as(db, 'authenticated', user, (tx) =>
      tx.query<{ name: string; kcal_per_100g: string; portions: { label: string; grams: number }[] }>(
        'select name, kcal_per_100g, portions from public.search_foods($1, 5)',
        [q],
      ),
    );
    return rows;
  };

  it('loads the foods', async () => {
    const { rows } = await db.query<{ n: number }>('select count(*)::int as n from public.foods');
    expect(rows[0].n).toBeGreaterThan(7000);
  });

  it('puts everyday foods first, by the words people type', async () => {
    expect((await searchAs('banana'))[0].name).toBe('Banana');
    expect((await searchAs('chicken breast'))[0].name).toBe('Chicken breast, roasted');
    expect((await searchAs('oatmeal'))[0].name).toBe('Oatmeal, cooked with water');
    expect((await searchAs('hamburger'))[0].name).toBe('Ground beef, 85% lean, cooked');
    expect((await searchAs('egg')).map((r) => r.name)).toEqual(expect.arrayContaining(['Egg, hard-boiled', 'Eggs, scrambled']));
  });

  it('forgives typos', async () => {
    expect((await searchAs('brocoli'))[0].name).toMatch(/^Broccoli/);
    expect((await searchAs('bannana'))[0].name).toBe('Banana');
  });

  it('returns household portions with grams, then 100 g', async () => {
    const [banana] = await searchAs('banana');
    expect(banana.portions[0]).toEqual(expect.objectContaining({ grams: expect.any(Number) }));
    expect(banana.portions.at(-1)).toEqual({ label: '100 g', grams: 100 });
    expect(Number(banana.kcal_per_100g)).toBeCloseTo(89, 0);
  });

  it('ignores one-letter and junk queries', async () => {
    expect(await searchAs('y')).toEqual([]);
    expect(await searchAs('qzxqzx')).toEqual([]);
  });
});

describe('The Edge Functions can reach every table', () => {
  it("gives the server role read and write on every app table (the live project doesn't by default)", async () => {
    const { rows } = await db.query<{ table_name: string; crud: string | null }>(
      `select t.table_name,
              string_agg(g.privilege_type, ',' order by g.privilege_type) filter (where g.privilege_type in ('SELECT','INSERT','UPDATE','DELETE')) as crud
         from information_schema.tables t
         left join information_schema.role_table_grants g
           on g.table_schema = t.table_schema and g.table_name = t.table_name and g.grantee = 'service_role'
        where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
        group by 1 order by 1`,
    );
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.filter((r) => r.crud !== 'DELETE,INSERT,SELECT,UPDATE')).toEqual([]);
  });

  it('lets the server role read a profile, as the AI functions do', async () => {
    const id = await addUser();
    await as(db, 'authenticated', id, (tx) => insertProfile(tx, id));
    const { rows } = await as(db, 'service_role', null, (tx) => tx.query<{ goal: string }>('select goal from public.profiles where id = $1', [id]));
    expect(rows).toHaveLength(1);
  });
});
