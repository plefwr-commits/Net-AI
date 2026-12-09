// Brings the live database up to date with supabase/migrations, one file at a time.
//
// Each file goes to the server together with its history row, as one request.
// Postgres runs a request with several statements as a single transaction, so a
// file either lands whole, with its row, or not at all. History is kept in
// supabase_migrations.schema_migrations, the same table the Supabase CLI uses,
// so `supabase migration list` reads the same thing.
//
// It talks to the Supabase Management API, so it only needs an access token:
// no database password and no direct database connection (GitHub's runners
// cannot reach the IPv6-only database host).

import fs from 'node:fs';
import path from 'node:path';

export type Row = Record<string, unknown>;
/** Runs SQL on the database and returns the rows of the last statement. */
export type RunSql = (sql: string) => Promise<Row[]>;

export interface Migration {
  version: string;
  name: string;
  sql: string;
}

export class ShipError extends Error {}

const FILE = /^(\d{14})_([a-z0-9_]+)\.sql$/;
const VERSION = /^\d{14}$/;
const PROJECT_REF = /^[a-z]{20}$/;

export function readMigrations(dir: string): Migration[] {
  return fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const match = FILE.exec(file);
      if (!match) throw new ShipError(`${file} needs a name like 20270101000100_what_it_does.sql`);
      return { version: match[1], name: match[2], sql: fs.readFileSync(path.join(dir, file), 'utf8') };
    });
}

export const HISTORY_TABLE_SQL = `create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text not null primary key, statements text[], name text);`;

const HISTORY_SQL = 'select version from supabase_migrations.schema_migrations order by version';
const APP_TABLES_SQL = "select count(*)::int as n from information_schema.tables where table_schema = 'public'";

/** Quotes text with a dollar tag that does not appear inside it. */
export function dollarQuote(text: string): string {
  let tag = 'ship';
  for (let i = 1; text.includes(`$${tag}$`); i += 1) tag = `ship${i}`;
  return `$${tag}$${text}$${tag}$`;
}

/** The history row for a file. Version and name were checked by readMigrations, so they are safe to inline. */
export function historyRowSql(migration: Migration, ran: boolean): string {
  const statements = ran ? `array[${dollarQuote(migration.sql)}]` : 'null';
  return `insert into supabase_migrations.schema_migrations (version, name, statements) values ('${migration.version}', '${migration.name}', ${statements});`;
}

/** One request: the file, then its history row. The newline ends a trailing `--` comment. */
export function applySql(migration: Migration): string {
  return `${migration.sql.trimEnd()}\n;\n${historyRowSql(migration, true)}`;
}

export const label = (migration: Migration): string => `${migration.version}_${migration.name}`;

export interface ShipOptions {
  /** Lists what would run and changes nothing else. */
  dryRun?: boolean;
  /**
   * Marks every file up to and including this version as already in place,
   * without running it. Only for a database that was set up by hand.
   */
  baseline?: string;
  log?: (line: string) => void;
}

export interface ShipResult {
  /** Files that were run, in order. */
  applied: Migration[];
  /** Files marked as in place without running (baseline). */
  baselined: Migration[];
  /** Files a dry run would have run. */
  wouldApply: Migration[];
  /** Files already in place before this run. */
  alreadyIn: number;
  /** Versions in the history that have no file here (made somewhere else). */
  unknown: string[];
}

async function landed(run: RunSql, version: string): Promise<boolean> {
  try {
    const rows = await run(`select 1 as here from supabase_migrations.schema_migrations where version = '${version}'`);
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function shipMigrations(run: RunSql, migrations: Migration[], options: ShipOptions = {}): Promise<ShipResult> {
  const log = options.log ?? (() => {});
  const { baseline, dryRun = false } = options;
  if (baseline !== undefined && (!VERSION.test(baseline) || !migrations.some((m) => m.version === baseline))) {
    throw new ShipError(`The baseline ${baseline} is not the version of a file in supabase/migrations.`);
  }

  await run(HISTORY_TABLE_SQL);
  const history = (await run(HISTORY_SQL)).map((row) => String(row.version));
  const inPlace = new Set(history);
  const known = new Set(migrations.map((m) => m.version));
  const unknown = history.filter((version) => !known.has(version));
  let pending = migrations.filter((m) => !inPlace.has(m.version));
  const result: ShipResult = { applied: [], baselined: [], wouldApply: [], alreadyIn: migrations.length - pending.length, unknown };

  for (const version of unknown) log(`History has ${version}, which has no file here. Leaving it alone.`);

  if (baseline !== undefined) {
    result.baselined = pending.filter((m) => m.version <= baseline);
    pending = pending.filter((m) => m.version > baseline);
    if (!dryRun && result.baselined.length > 0) {
      await run(result.baselined.map((m) => historyRowSql(m, false)).join('\n'));
    }
    for (const m of result.baselined) log(`Marked ${label(m)} as already in place`);
  } else if (history.length === 0 && pending.length > 0) {
    const rows = await run(APP_TABLES_SQL);
    if (Number(rows[0]?.n ?? 0) > 0) {
      throw new ShipError(
        'The database already has tables but no update history, so it is not clear which files are in place. ' +
          'Run the Ship workflow by hand once with "baseline" set to the newest file that is already applied.',
      );
    }
  }

  if (dryRun) {
    result.wouldApply = pending;
    for (const m of pending) log(`Would apply ${label(m)}`);
    return result;
  }

  const newest = history.filter((version) => known.has(version)).at(-1) ?? '';
  for (const m of pending) {
    log(m.version < newest ? `Applying ${label(m)} (older than ${newest}, so it runs late)` : `Applying ${label(m)}`);
    try {
      await run(applySql(m));
    } catch (error) {
      // The reply can be lost after the server committed. The history row says for sure.
      if (await landed(run, m.version)) {
        log(`${label(m)} landed even though the reply was lost`);
      } else {
        const reason = error instanceof Error ? error.message : String(error);
        throw new ShipError(`${label(m)} did not apply, and nothing from it was kept. ${reason}`);
      }
    }
    result.applied.push(m);
  }
  return result;
}

/** RunSql over the Supabase Management API. Never puts the token in an error. */
export function managementApi(token: string, projectRef: string, fetchImpl: typeof fetch = fetch): RunSql {
  if (!token) throw new ShipError('SUPABASE_ACCESS_TOKEN is not set.');
  if (!PROJECT_REF.test(projectRef)) throw new ShipError('SUPABASE_PROJECT_REF should be the 20 letters at the start of the project URL.');
  const url = `https://api.supabase.com/v1/projects/${projectRef}/database/query`;
  return async (sql) => {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    const text = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new ShipError(`Supabase refused the access token (${response.status}). Make a new one and save it as the SUPABASE_ACCESS_TOKEN secret.`);
    }
    if (!response.ok) throw new ShipError(`Supabase said ${response.status}: ${text.slice(0, 400)}`);
    if (!text.trim()) return [];
    const rows: unknown = JSON.parse(text);
    return Array.isArray(rows) ? (rows as Row[]) : [];
  };
}

/** Markdown for the GitHub run page. */
export function summaryMarkdown(result: ShipResult, dryRun: boolean): string {
  const lines = ['### Database', ''];
  const list = (items: Migration[]) => items.map((m) => `- \`${m.version}\` ${m.name.replace(/_/g, ' ')}`);
  if (result.baselined.length > 0) lines.push(`Marked ${result.baselined.length} as already in place.`, '');
  if (dryRun) {
    lines.push(result.wouldApply.length === 0 ? 'Up to date. Nothing would run.' : `Would apply ${result.wouldApply.length}:`);
    lines.push(...list(result.wouldApply));
  } else if (result.applied.length === 0) {
    lines.push(`Up to date. All ${result.alreadyIn + result.baselined.length} updates are in place.`);
  } else {
    lines.push(`Applied ${result.applied.length} new ${result.applied.length === 1 ? 'update' : 'updates'}:`, ...list(result.applied));
  }
  if (result.unknown.length > 0) lines.push('', `History also has ${result.unknown.join(', ')}, made somewhere else.`);
  return `${lines.join('\n')}\n`;
}
