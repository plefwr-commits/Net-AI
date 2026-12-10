// The Edge Function deploy script (Stage 41, Stage 50): every function is
// deployed, shared folders are not, and only plus-webhook (called by
// RevenueCat, not the app) skips Supabase's sign-in check. Runs the real
// script with a stand-in npx that writes down what it was asked to do.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function deployCalls(): string[][] {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-fns-'));
  const log = path.join(bin, 'calls.txt');
  fs.writeFileSync(path.join(bin, 'npx'), `#!/usr/bin/env bash\necho "$*" >> "${log}"\n`, { mode: 0o755 });
  try {
    execFileSync('bash', ['scripts/ship/deploy-functions.sh'], {
      cwd: process.cwd(),
      env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, SUPABASE_ACCESS_TOKEN: 'token', SUPABASE_PROJECT_REF: 'ref', GITHUB_STEP_SUMMARY: '/dev/null' },
      stdio: 'pipe',
    });
    return fs
      .readFileSync(log, 'utf8')
      .trim()
      .split('\n')
      .map((line) => line.split(' '));
  } finally {
    fs.rmSync(bin, { recursive: true, force: true });
  }
}

const functionDirs = fs
  .readdirSync(path.join(process.cwd(), 'supabase/functions'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(process.cwd(), 'supabase/functions', d.name, 'index.ts')))
  .map((d) => d.name)
  .sort();

describe('deploy-functions.sh', () => {
  const calls = deployCalls();
  const byName = new Map(calls.map((args) => [args[args.indexOf('deploy') + 1], args]));

  it('deploys every function once, and no shared folder', () => {
    expect([...byName.keys()].sort()).toEqual(functionDirs);
    expect(calls).toHaveLength(functionDirs.length);
    expect(functionDirs).toContain('plus-webhook');
  });

  it('skips the sign-in check only for the RevenueCat webhook', () => {
    for (const [name, args] of byName) {
      expect(args.includes('--no-verify-jwt')).toBe(name === 'plus-webhook');
      expect(args).toEqual(expect.arrayContaining(['--project-ref', 'ref', '--use-api']));
    }
  });
});
