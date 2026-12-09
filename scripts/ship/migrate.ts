// Applies new files in supabase/migrations to the live database.
//
//   SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=... npx tsx scripts/ship/migrate.ts [--dry-run] [--baseline <version>]
//
// The Ship workflow runs this on every push to the ship branch. See STAGE41.md.

import fs from 'node:fs';
import path from 'node:path';

import { label, managementApi, readMigrations, ShipError, shipMigrations, summaryMarkdown } from './migrations.ts';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const at = args.indexOf('--baseline');
  const baseline = (at >= 0 ? args[at + 1] : process.env.SHIP_BASELINE)?.trim() || undefined;

  const run = managementApi(process.env.SUPABASE_ACCESS_TOKEN ?? '', process.env.SUPABASE_PROJECT_REF ?? '');
  const migrations = readMigrations(path.join(process.cwd(), 'supabase/migrations'));
  const result = await shipMigrations(run, migrations, { dryRun, baseline, log: (line) => console.log(line) });

  const summary = summaryMarkdown(result, dryRun);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  if (!dryRun && result.applied.length > 0) console.log(`Newest in place: ${label(result.applied[result.applied.length - 1])}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof ShipError ? error.message : error);
  process.exit(1);
});
