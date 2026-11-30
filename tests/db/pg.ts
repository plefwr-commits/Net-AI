// Runs the real Supabase migrations in PGlite (Postgres compiled to WebAssembly),
// so constraints, triggers, RLS and the delete cascade are tested without Docker.

import fs from 'node:fs';
import path from 'node:path';

import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

export function migrationFiles(): string[] {
  const dir = 'supabase/migrations';
  return fs
    .readdirSync(path.join(root, dir))
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => `${dir}/${f}`);
}

export async function freshDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  await db.exec(read('tests/db/supabase-stub.sql'));
  for (const file of migrationFiles()) await db.exec(read(file));
  return db;
}

export type Role = 'anon' | 'authenticated' | 'service_role';

/** Runs `work` as an API role, the way PostgREST would for that JWT. */
export function as<T>(db: PGlite, role: Role, userId: string | null, work: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? '']);
    return work(tx);
  });
}

let counter = 0;
/** A fresh auth user id. */
export function newUserId(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
}

export function newMealId(): string {
  counter += 1;
  return `10000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
}
