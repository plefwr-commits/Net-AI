// The SQL constraints and the TypeScript rules describe the same things.
// These checks fail if one side changes without the other.

import fs from 'node:fs';
import path from 'node:path';

import { FREE_AI_ACTIONS_PER_DAY, USER_AI_ACTIONS_PER_DAY } from '@core/aiLimits.ts';
import { BODY_LIMITS } from '@core/eligibility.ts';
import { ANALYTICS_EVENTS } from '@core/events.ts';
import { MILESTONE_KEYS } from '@core/milestones.ts';
import { PLUS_STEPS, PLUS_TOP_STEP } from '@core/plus.ts';
import { MEAL_SOURCES } from '@core/types.ts';

import { copy } from '@/copy/en-US.ts';

import { migrationFiles } from '../db/pg.ts';

const root = process.cwd();
const tables = fs.readFileSync(path.join(root, 'supabase/migrations/20261130000100_tables.sql'), 'utf8');
const allMigrations = migrationFiles()
  .map((f) => fs.readFileSync(path.join(root, f), 'utf8'))
  .join('\n');

/** The latest CHECK list for a column, across every migration in order. */
function sqlList(column: string): string[] {
  const matches = [...allMigrations.matchAll(new RegExp(`check \\(${column} in \\(([^)]*)\\)`, 'g'))];
  const last = matches.at(-1);
  if (!last) throw new Error(`No CHECK list for ${column}`);
  return [...last[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

function sqlBetween(column: string): [number, number] {
  const m = new RegExp(`${column} numeric\\([^)]*\\) not null check \\(${column} between (\\d+) and (\\d+)\\)`).exec(tables);
  if (!m) throw new Error(`No range for ${column}`);
  return [Number(m[1]), Number(m[2])];
}

describe('SQL and TypeScript agree', () => {
  it('on milestone keys', () => {
    expect(sqlList('milestone_key')).toEqual([...MILESTONE_KEYS]);
  });

  it('on analytics events', () => {
    expect(sqlList('event')).toEqual([...ANALYTICS_EVENTS]);
  });

  it('on meal sources', () => {
    expect(sqlList('source')).toEqual([...MEAL_SOURCES]);
  });

  it('on body limits', () => {
    expect(sqlBetween('height_cm')).toEqual([BODY_LIMITS.heightCm.min, BODY_LIMITS.heightCm.max]);
    expect(sqlBetween('weight_kg')).toEqual([BODY_LIMITS.weightKg.min, BODY_LIMITS.weightKg.max]);
  });

  it('on Plus price steps (Stage 50)', () => {
    expect(allMigrations).toContain(`step smallint check (step between 1 and ${PLUS_TOP_STEP})`);
    expect(allMigrations).toContain(`pending_step smallint check (pending_step between 1 and ${PLUS_TOP_STEP})`);
    expect(allMigrations).toContain(`check (cardinality(step_months) = ${PLUS_STEPS.length})`);
    expect(allMigrations).toContain(`'{${PLUS_STEPS.map(() => 0).join(',')}}'`);
  });

  it('on the AI limits the app tells people about (Stage 50)', () => {
    expect(copy.ai.freeLimit).toContain(String(FREE_AI_ACTIONS_PER_DAY));
    expect(copy.ai.freeLimit).not.toContain(String(USER_AI_ACTIONS_PER_DAY));
  });
});
