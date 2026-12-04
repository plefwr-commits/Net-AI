// Stage 30 database changes: friend crews. Private codes, up to 6 friends,
// one crew each, no direct table access, only the fields crews show, preset
// cheers once per kind a day, and nothing left behind when people leave.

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

type View = {
  crew: { id: string; name: string; code: string };
  me: string;
  members: { user_id: string; display_name: string; color: number; status: Record<string, unknown> | null }[];
  cheers: { from_user: string; to_user: string; kind: string; day: string }[];
} | null;

const call = async <T>(me: string, sql: string, params: unknown[] = []): Promise<T> =>
  as(db, 'authenticated', me, async (tx) => (await tx.query<{ r: T }>(`select ${sql} as r`, params)).rows[0].r);

const create = (me: string, name: string, display: string) => call<View>(me, 'public.create_crew($1, $2)', [name, display]);
const join = (me: string, code: string, display: string) => call<View>(me, 'public.join_crew($1, $2)', [code, display]);
const view = (me: string) => call<View>(me, 'public.crew_snapshot()');
const today = () => new Date().toISOString().slice(0, 10);

describe('Stage 30: friend crews', () => {
  it('starts a crew with a private code, and friends join with it', async () => {
    const alex = await user();
    const sam = await user();
    const made = await create(alex, ' Protein Squad ', 'Alex');
    expect(made!.crew.name).toBe('Protein Squad');
    expect(made!.crew.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(made!.members).toEqual([expect.objectContaining({ user_id: alex, display_name: 'Alex', color: 0, status: null })]);

    const joined = await join(sam, made!.crew.code.toLowerCase(), 'Sam');
    expect(joined!.crew.id).toBe(made!.crew.id);
    expect(joined!.members.map((m) => [m.display_name, m.color])).toEqual([
      ['Alex', 0],
      ['Sam', 1],
    ]);
    // Joining again is fine; another crew is not.
    expect((await join(sam, made!.crew.code, 'Sam'))!.members).toHaveLength(2);
    await expect(create(sam, 'Second', 'Sam')).rejects.toThrow(/already_in_crew/);
    await expect(join(await user(), 'ZZZZZZ', 'Kim')).rejects.toThrow(/crew_not_found/);
    expect(await view(await user())).toBeNull();
  });

  it('holds 6 at most', async () => {
    const owner = await user();
    const made = await create(owner, 'Six', 'One');
    for (let i = 2; i <= 6; i++) await join(await user(), made!.crew.code, `Friend ${i}`);
    await expect(join(await user(), made!.crew.code, 'Seven')).rejects.toThrow(/crew_full/);
  });

  it('keeps the tables closed: no direct reads or writes, and nothing for anon', async () => {
    const me = await user();
    await create(me, 'Closed', 'Me');
    for (const table of ['crews', 'crew_members', 'crew_status', 'crew_cheers']) {
      await expect(as(db, 'authenticated', me, (tx) => tx.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    }
    await expect(as(db, 'anon', null, (tx) => tx.query(`select public.crew_snapshot()`))).rejects.toThrow(/permission denied/);
  });

  it('shares only the fields crews show, and only with crewmates', async () => {
    const alex = await user();
    const sam = await user();
    const stranger = await user();
    const made = await create(alex, 'Fields', 'Alex');
    await join(sam, made!.crew.code, 'Sam');
    await create(stranger, 'Elsewhere', 'Kim');
    await call(sam, 'public.push_crew_status($1)', [
      JSON.stringify({ date: today(), week: today(), logged: true, protein_hit: false, protein_pct: 140, streak: 4, level: 3, season_tier: 99, calories: 1800, weight_kg: 70 }),
    ]);
    const seen = (await view(alex))!.members.find((m) => m.user_id === sam)!.status;
    expect(seen).toEqual({ date: today(), week: today(), logged: true, protein_hit: false, protein_pct: 100, streak: 4, level: 3, season_tier: 12, power_ups_week: 0, protein_days_week: 0 });
    expect(JSON.stringify(await view(stranger))).not.toContain(sam);
    // Not in a crew: pushing does nothing.
    const loner = await user();
    await call(loner, 'public.push_crew_status($1)', [JSON.stringify({ logged: true })]);
    expect((await db.query('select 1 from public.crew_status where user_id = $1', [loner])).rows).toHaveLength(0);
  });

  it('sends preset cheers to crewmates, once per kind a day', async () => {
    const alex = await user();
    const sam = await user();
    const stranger = await user();
    const made = await create(alex, 'Cheers', 'Alex');
    await join(sam, made!.crew.code, 'Sam');
    const cheer = (from: string, to: string, kind: string, day = today()) => call<boolean>(from, 'public.send_cheer($1, $2, $3)', [to, kind, day]);
    expect(await cheer(alex, sam, 'high_five')).toBe(true);
    expect(await cheer(alex, sam, 'high_five')).toBe(false);
    expect(await cheer(alex, sam, 'fire')).toBe(true);
    await expect(cheer(alex, sam, 'nope')).rejects.toThrow(/crew_cheers_kind_check/);
    await expect(cheer(alex, alex, 'fire')).rejects.toThrow(/not_crewmates/);
    await expect(cheer(stranger, sam, 'fire')).rejects.toThrow(/not_crewmates/);
    await expect(cheer(alex, sam, 'flex', '2020-01-01')).rejects.toThrow(/bad_day/);
    const samSees = (await view(sam))!.cheers;
    expect(samSees.map((c) => c.kind).sort()).toEqual(['fire', 'high_five']);
    expect(samSees.every((c) => c.from_user === alex && c.to_user === sam)).toBe(true);
  });

  it('leaving takes your day with you, and the last one out ends the crew', async () => {
    const alex = await user();
    const sam = await user();
    const made = await create(alex, 'Leaving', 'Alex');
    await join(sam, made!.crew.code, 'Sam');
    await call(sam, 'public.push_crew_status($1)', [JSON.stringify({ logged: true })]);
    await call(sam, 'public.leave_crew()');
    expect(await view(sam)).toBeNull();
    expect((await view(alex))!.members).toHaveLength(1);
    expect((await db.query('select 1 from public.crew_status where user_id = $1', [sam])).rows).toHaveLength(0);
    await call(alex, 'public.leave_crew()');
    expect((await db.query('select 1 from public.crews where id = $1', [made!.crew.id])).rows).toHaveLength(0);
  });

  it('deleting the account removes you from the crew', async () => {
    const alex = await user();
    const sam = await user();
    const made = await create(alex, 'Gone', 'Alex');
    await join(sam, made!.crew.code, 'Sam');
    await call(alex, 'public.send_cheer($1, $2, $3)', [sam, 'flex', today()]);
    await db.query('delete from auth.users where id = $1', [sam]);
    const left = await view(alex);
    expect(left!.members.map((m) => m.display_name)).toEqual(['Alex']);
    expect(left!.cheers).toEqual([]);
  });

  it('a guest who signs up keeps their crew', async () => {
    const guest = await user();
    const account = await user();
    const friend = await user();
    const made = await create(friend, 'Claimed', 'Friend');
    await join(guest, made!.crew.code, 'Sam');
    await as(db, 'service_role', null, (tx) => tx.query('select public.claim_guest($1, $2)', [guest, account]));
    expect((await view(account))!.members.map((m) => m.user_id)).toEqual([friend, account]);
  });
});
