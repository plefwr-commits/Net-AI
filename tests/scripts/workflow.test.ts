import fs from 'node:fs';
import path from 'node:path';

import yaml from 'js-yaml';

interface Step {
  name?: string;
  id?: string;
  uses?: string;
  run?: string;
  if?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
}
interface Job {
  name: string;
  needs?: string | string[];
  if?: string;
  env?: Record<string, string>;
  permissions?: Record<string, string>;
  steps: Step[];
}
interface Workflow {
  on: Record<string, { inputs?: Record<string, unknown> } | null>;
  env: Record<string, string>;
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
}

const root = process.cwd();
const file = path.join(root, '.github/workflows/ship.yml');
const text = fs.readFileSync(file, 'utf8');
const wf = yaml.load(text) as Workflow;
const { check, server, web } = wf.jobs;
const runs = (job: Job) => job.steps.map((s) => s.run ?? '').join('\n');
const SHIP_BRANCH_ONLY = "github.event_name != 'pull_request' && github.ref_name == (vars.SHIP_BRANCH || 'stage-1')";

describe('Ship workflow', () => {
  it('checks every push and pull request with the same command as locally', () => {
    expect(Object.keys(wf.on).sort()).toEqual(['pull_request', 'push', 'workflow_dispatch']);
    expect(wf.on.push).toEqual({ 'branches-ignore': ['gh-pages'] });
    expect(runs(check)).toContain('npm ci');
    expect(runs(check)).toContain('npm run check');
    expect(check.if).toBeUndefined();
  });

  it('only changes the server and web link from the ship branch, after the checks pass', () => {
    expect(server.needs).toBe('check');
    expect(web.needs).toEqual(['check', 'server']);
    expect(server.if).toBe(SHIP_BRANCH_ONLY);
    expect(web.if).toBe(`${SHIP_BRANCH_ONLY} && !inputs.dry_run`);
  });

  it('keeps the access token in the server job, behind the key check, and never prints it', () => {
    const secretLines = text.split('\n').filter((line) => line.includes('secrets.'));
    expect(secretLines).toEqual(['      SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}']);
    expect(server.env).toEqual({ SUPABASE_ACCESS_TOKEN: '${{ secrets.SUPABASE_ACCESS_TOKEN }}' });
    expect(text).not.toMatch(/echo[^\n]*\$\{?SUPABASE_ACCESS_TOKEN/);
    const [look, ...rest] = server.steps;
    expect(look.id).toBe('key');
    for (const step of rest) expect(step.if).toMatch(/^steps\.key\.outputs\.ready == 'true'/);
  });

  it('runs the database before the functions, and skips the functions on a dry run', () => {
    const names = server.steps.map((s) => s.name ?? s.uses);
    expect(names.indexOf('Database updates')).toBeLessThan(names.indexOf('Edge Functions'));
    const fns = server.steps.find((s) => s.name === 'Edge Functions');
    expect(fns?.if).toContain('!inputs.dry_run');
  });

  it('passes hand-typed inputs through env, never straight into a script', () => {
    for (const job of Object.values(wf.jobs)) {
      for (const step of job.steps) expect(step.run ?? '').not.toContain('${{');
    }
    expect(Object.keys(wf.on.workflow_dispatch?.inputs ?? {}).sort()).toEqual(['baseline', 'dry_run']);
  });

  it('only lets the web job write to the repository', () => {
    expect(wf.permissions).toEqual({ contents: 'read' });
    expect(web.permissions).toEqual({ contents: 'write' });
    expect(check.permissions).toBeUndefined();
    expect(server.permissions).toBeUndefined();
    for (const job of [check, server]) {
      for (const step of job.steps.filter((s) => s.uses?.startsWith('actions/checkout'))) expect(step.with?.['persist-credentials']).toBe(false);
    }
  });

  it('points at scripts that exist and at the same project as the app', () => {
    const scripts = [...text.matchAll(/(?:node|bash) (scripts\/ship\/[\w.-]+)/g)].map((m) => m[1]);
    expect(scripts.sort()).toEqual(['scripts/ship/check-pages.ts', 'scripts/ship/deploy-functions.sh', 'scripts/ship/migrate.ts', 'scripts/ship/publish-pages.sh']);
    for (const script of scripts) expect(fs.existsSync(path.join(root, script))).toBe(true);

    const eas = JSON.parse(fs.readFileSync(path.join(root, 'eas.json'), 'utf8'));
    expect(eas.build.base.env.EXPO_PUBLIC_SUPABASE_URL).toBe(`https://${wf.env.SUPABASE_PROJECT_REF}.supabase.co`);
    expect(wf.env.SUPABASE_CLI).toMatch(/^supabase@\d+\.\d+\.\d+$/);
    expect(fs.readFileSync(path.join(root, 'scripts/ship/deploy-functions.sh'), 'utf8')).toContain(`\${SUPABASE_CLI:-${wf.env.SUPABASE_CLI}}`);
  });

  it('pins every action to a major version', () => {
    const uses = Object.values(wf.jobs).flatMap((job) => job.steps.map((s) => s.uses).filter((u): u is string => !!u));
    expect(uses.length).toBeGreaterThan(0);
    for (const action of uses) expect(action).toMatch(/^actions\/(checkout|setup-node)@v\d+$/);
  });
});
