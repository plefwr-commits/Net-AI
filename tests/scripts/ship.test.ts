import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

import {
  applySql,
  dollarQuote,
  type Migration,
  managementApi,
  readMigrations,
  type Row,
  type RunSql,
  ShipError,
  shipMigrations,
  summaryMarkdown,
} from '../../scripts/ship/migrations.ts';

const dir = path.join(process.cwd(), 'supabase/migrations');
const all = readMigrations(dir);
const stub = fs.readFileSync(path.join(process.cwd(), 'tests/db/supabase-stub.sql'), 'utf8');

const open: PGlite[] = [];
afterAll(async () => {
  await Promise.all(open.map((db) => db.close()));
});

async function stubDb(): Promise<{ db: PGlite; run: RunSql; sent: string[] }> {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  open.push(db);
  await db.exec(stub);
  const sent: string[] = [];
  const run: RunSql = async (sql) => {
    sent.push(sql);
    const results = await db.exec(sql);
    return (results.at(-1)?.rows ?? []) as Row[];
  };
  return { db, run, sent };
}

async function history(db: PGlite): Promise<string[]> {
  const res = await db.query<{ version: string }>('select version from supabase_migrations.schema_migrations order by version');
  return res.rows.map((r) => r.version);
}

async function hasTable(db: PGlite, name: string): Promise<boolean> {
  const res = await db.query<{ t: string | null }>(`select to_regclass('public.${name}')::text as t`);
  return res.rows[0].t !== null;
}

const fake = (version: string, sql: string, name = 'test_step'): Migration => ({ version, name, sql });

describe('Ship: reading supabase/migrations', () => {
  it('reads every file in order with a unique version', () => {
    expect(all.length).toBe(fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).length);
    const versions = all.map((m) => m.version);
    expect(new Set(versions).size).toBe(versions.length);
    expect([...versions].sort()).toEqual(versions);
    expect(all[0].name).toBe('tables');
  });

  it('refuses a file whose name does not start with a version', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-'));
    fs.writeFileSync(path.join(tmp, 'add_things.sql'), 'select 1;');
    expect(() => readMigrations(tmp)).toThrow(ShipError);
    fs.rmSync(tmp, { recursive: true });
  });

  it('quotes text that already holds the dollar tag', () => {
    expect(dollarQuote('a $ship$ b')).toBe('$ship1$a $ship$ b$ship1$');
    expect(applySql(fake('20990101000100', 'select 1 -- trailing note'))).toContain('trailing note\n;\ninsert into');
  });
});

describe('Ship: applying to a database', () => {
  jest.setTimeout(60_000);

  it('sets up a fresh database from every file, then has nothing to do', async () => {
    const { db, run } = await stubDb();
    const first = await shipMigrations(run, all);
    expect(first.applied.map((m) => m.version)).toEqual(all.map((m) => m.version));
    expect(await history(db)).toEqual(all.map((m) => m.version));
    expect(await hasTable(db, 'profiles')).toBe(true);

    const saved = await db.query<{ statements: string[] }>("select statements from supabase_migrations.schema_migrations where name = 'tables'");
    expect(saved.rows[0].statements[0]).toBe(all[0].sql);

    const again = await shipMigrations(run, all);
    expect(again.applied).toEqual([]);
    expect(again.alreadyIn).toBe(all.length);
    expect(summaryMarkdown(again, false)).toContain(`Up to date. All ${all.length} updates are in place.`);
  });

  it('picks up where the server stopped, one request per file', async () => {
    const { db, run, sent } = await stubDb();
    const cut = all.length - 6;
    await shipMigrations(run, all.slice(0, cut));
    sent.length = 0;

    const lines: string[] = [];
    const result = await shipMigrations(run, all, { log: (l) => lines.push(l) });
    expect(result.applied.map((m) => m.version)).toEqual(all.slice(cut).map((m) => m.version));
    expect(result.alreadyIn).toBe(cut);
    expect(sent.filter((sql) => sql.includes('insert into supabase_migrations.schema_migrations'))).toHaveLength(6);
    expect(lines).toHaveLength(6);
    expect(await history(db)).toHaveLength(all.length);
    expect(summaryMarkdown(result, false)).toContain('Applied 6 new updates:');
  });

  it('keeps nothing from a file that fails, and stops there', async () => {
    const { db, run } = await stubDb();
    const steps = [
      fake('20990101000100', 'create table public.first_step (id int);', 'first'),
      fake('20990101000200', 'create table public.half_step (id int);\nselect 1 / 0;', 'broken'),
      fake('20990101000300', 'create table public.never_step (id int);', 'after'),
    ];
    await expect(shipMigrations(run, steps)).rejects.toThrow('20990101000200_broken did not apply, and nothing from it was kept');
    expect(await hasTable(db, 'first_step')).toBe(true);
    expect(await hasTable(db, 'half_step')).toBe(false);
    expect(await hasTable(db, 'never_step')).toBe(false);
    expect(await history(db)).toEqual(['20990101000100']);

    steps[1] = fake('20990101000200', 'create table public.half_step (id int);', 'broken');
    const fixed = await shipMigrations(run, steps);
    expect(fixed.applied.map((m) => m.name)).toEqual(['broken', 'after']);
  });

  it('counts a file as in place when the reply was lost after it landed', async () => {
    const { db, run } = await stubDb();
    let lose = true;
    const flaky: RunSql = async (sql) => {
      const rows = await run(sql);
      if (lose && sql.includes('lost_reply')) {
        lose = false;
        throw new Error('socket hang up');
      }
      return rows;
    };
    const lines: string[] = [];
    const result = await shipMigrations(flaky, [fake('20990101000100', 'create table public.lost_reply (id int);')], { log: (l) => lines.push(l) });
    expect(result.applied).toHaveLength(1);
    expect(lines.at(-1)).toContain('landed even though the reply was lost');
    expect(await history(db)).toEqual(['20990101000100']);
  });

  it('will not guess on a database set up by hand, until told a baseline', async () => {
    const { db, run } = await stubDb();
    const early = all.slice(0, 3);
    for (const m of early) await db.exec(m.sql);

    await expect(shipMigrations(run, all)).rejects.toThrow('already has tables but no update history');
    expect(await history(db)).toEqual([]);

    const plan = await shipMigrations(run, all, { baseline: early[2].version, dryRun: true });
    expect(plan.baselined.map((m) => m.version)).toEqual(early.map((m) => m.version));
    expect(plan.wouldApply).toHaveLength(all.length - 3);
    expect(await history(db)).toEqual([]);
    expect(summaryMarkdown(plan, true)).toContain(`Would apply ${all.length - 3}:`);

    const result = await shipMigrations(run, all, { baseline: early[2].version });
    expect(result.baselined).toHaveLength(3);
    expect(result.applied).toHaveLength(all.length - 3);
    expect(await history(db)).toEqual(all.map((m) => m.version));
    const marked = await db.query<{ statements: string[] | null }>(`select statements from supabase_migrations.schema_migrations where version = '${early[0].version}'`);
    expect(marked.rows[0].statements).toBeNull();
  });

  it('refuses a baseline that is not one of the files', async () => {
    const { run } = await stubDb();
    await expect(shipMigrations(run, all, { baseline: '20200101000000' })).rejects.toThrow('is not the version of a file');
  });

  it('leaves history rows it does not know about alone', async () => {
    const { db, run } = await stubDb();
    await shipMigrations(run, all.slice(0, 2));
    await db.exec("insert into supabase_migrations.schema_migrations (version, name) values ('20990909000000', 'from_dashboard')");
    const lines: string[] = [];
    const result = await shipMigrations(run, all.slice(0, 2), { log: (l) => lines.push(l) });
    expect(result.unknown).toEqual(['20990909000000']);
    expect(lines[0]).toContain('no file here');
    expect(summaryMarkdown(result, false)).toContain('made somewhere else');
  });
});

describe('Ship: talking to Supabase', () => {
  const ref = 'abcdefghijklmnopqrst';
  const reply = (status: number, body: string) => ({ ok: status < 300, status, text: async () => body }) as Response;

  it('posts SQL to the project query endpoint with the token', async () => {
    const calls: Array<[string, RequestInit]> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return reply(201, '[{"version":"1"}]');
    }) as unknown as typeof fetch;
    const rows = await managementApi('sbp_test', ref, fetchImpl)('select 1');
    expect(rows).toEqual([{ version: '1' }]);
    expect(calls[0][0]).toBe(`https://api.supabase.com/v1/projects/${ref}/database/query`);
    expect(calls[0][1].method).toBe('POST');
    expect((calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer sbp_test');
    expect(JSON.parse(String(calls[0][1].body))).toEqual({ query: 'select 1' });
  });

  it('explains a refused token without repeating it', async () => {
    const fetchImpl = (async () => reply(401, 'Unauthorized')) as unknown as typeof fetch;
    const error = await managementApi('sbp_secret_value', ref, fetchImpl)('select 1').catch((e: Error) => e);
    expect(error).toBeInstanceOf(ShipError);
    expect((error as Error).message).toContain('SUPABASE_ACCESS_TOKEN secret');
    expect((error as Error).message).not.toContain('sbp_secret_value');
  });

  it('passes on server errors and treats an empty reply as no rows', async () => {
    const failing = (async () => reply(400, '{"message":"syntax error at or near"}')) as unknown as typeof fetch;
    await expect(managementApi('t', ref, failing)('selec 1')).rejects.toThrow('Supabase said 400');
    const empty = (async () => reply(201, '')) as unknown as typeof fetch;
    await expect(managementApi('t', ref, empty)('select 1')).resolves.toEqual([]);
  });

  it('checks the token and project before sending anything', () => {
    expect(() => managementApi('', ref)).toThrow('SUPABASE_ACCESS_TOKEN is not set');
    expect(() => managementApi('t', 'https://x.supabase.co')).toThrow('20 letters');
  });
});
