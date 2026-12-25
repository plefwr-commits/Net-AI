// Measures real Claude latency for each AI call, on the models the Edge
// Functions will use (CLAUDE_MODEL_VISION / CLAUDE_MODEL_TEXT, or the defaults).
//
//   ANTHROPIC_API_KEY=... npm run latency -- --photo ./meal.jpg --runs 5
//
// Options:
//   --photo <file>   JPEG (or PNG) to scan. Use one at most 1024 px on its
//                    longest side, as the app sends. Without it, the photo scan is skipped.
//   --menu <file>    JPEG of one page of a menu, at most 1568 px on its longest
//                    side, as the app sends. Without it, the menu scan is skipped.
//   --runs <n>       Calls per action (default 5).
//   --craving <txt>  Craving for Swap It (default "Oreo Blizzard").
//   --only <list>    Comma list of: photo_scan, menu_scan, what_fits, swap, swap_recipe.
//
// Each call goes through the same callStructured() the Edge Functions use,
// so retries, schema checks and copy rules are included in the timing.
// Every run spends real API credit.

import fs from 'node:fs';
import path from 'node:path';

import Anthropic from '@anthropic-ai/sdk';

import {
  menuPageSpec,
  photoScanSpec,
  recipeSpec,
  swapSpec,
  type SwapOption,
  type SwapResult,
  whatFitsSpec,
} from '../supabase/functions/_shared/core/aiSchemas.ts';
import { callStructured, type ModelRole, resolveModel, type StructuredCall } from '../supabase/functions/_shared/claude.ts';
import {
  AI_CALL_LIMITS,
  MENU_SCAN_SYSTEM,
  menuScanContent,
  PHOTO_SCAN_SYSTEM,
  photoScanContent,
  RECIPE_SYSTEM,
  recipeContent,
  SWAP_SYSTEM,
  swapContent,
  WHAT_FITS_SYSTEM,
  whatFitsContent,
} from '../supabase/functions/_shared/prompts.ts';

type Action = keyof typeof AI_CALL_LIMITS;

/** End-to-end targets from the spec (Claude time is most, not all, of it). */
const TARGET_MS: Partial<Record<Action, number>> = { menu_scan: 8000, what_fits: 4000, swap: 5000, swap_recipe: 5000 };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return Number.NaN;
  const i = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, i)];
}

interface RunResult {
  ms: number;
  ok: boolean;
  attempts: number;
}

async function time<T>(call: StructuredCall<T>): Promise<RunResult & { value?: T }> {
  const start = performance.now();
  const result = await callStructured(call);
  const ms = performance.now() - start;
  return result.ok ? { ms, ok: true, attempts: result.attempts, value: result.value } : { ms, ok: false, attempts: result.attempts };
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    console.error('Set ANTHROPIC_API_KEY first.');
    process.exit(1);
  }
  const runs = Math.max(1, Number(arg('runs') ?? 5));
  const craving = arg('craving') ?? 'Oreo Blizzard';
  const only = new Set((arg('only') ?? 'photo_scan,menu_scan,what_fits,swap,swap_recipe').split(',') as Action[]);
  const photoPath = arg('photo');

  const api = new Anthropic().beta.messages;
  const env = (name: string) => process.env[name];
  const model = (role: ModelRole) => resolveModel(role, env);

  let photoBase64: string | null = null;
  if (only.has('photo_scan')) {
    if (!photoPath) {
      console.warn('No --photo given: skipping photo_scan.');
      only.delete('photo_scan');
    } else {
      const bytes = fs.readFileSync(path.resolve(photoPath));
      if (bytes.length > 600_000) console.warn(`Photo is ${Math.round(bytes.length / 1000)} KB; the app sends about 100-300 KB.`);
      photoBase64 = bytes.toString('base64');
    }
  }

  let menuBase64: string | null = null;
  const menuPath = arg('menu');
  if (only.has('menu_scan') && menuPath) menuBase64 = fs.readFileSync(path.resolve(menuPath)).toString('base64');
  else if (only.delete('menu_scan')) console.warn('No --menu given: skipping menu_scan.');

  let swapOption: SwapOption = {
    name: 'Chocolate protein frozen yogurt with cookie crumbles',
    portion: '1 bowl (250 g)',
    calories: 380,
    protein_g: 32,
    fiber_g: 4,
    gain_line: '+20g protein, same cookies and cream hit',
  };

  const results: { action: Action; model: string; runs: RunResult[] }[] = [];

  for (const action of ['photo_scan', 'menu_scan', 'what_fits', 'swap', 'swap_recipe'] as Action[]) {
    if (!only.has(action)) continue;
    const role: ModelRole = action === 'photo_scan' || action === 'menu_scan' ? 'vision' : 'text';
    const limits = AI_CALL_LIMITS[action];
    const runsFor: RunResult[] = [];
    process.stdout.write(`${action} on ${model(role)} `);
    for (let i = 0; i < runs; i++) {
      let r: RunResult;
      if (action === 'photo_scan') {
        r = await time({ api, model: model(role), spec: photoScanSpec, system: PHOTO_SCAN_SYSTEM, content: photoScanContent(photoBase64!), ...limits });
      } else if (action === 'menu_scan') {
        r = await time({ api, model: model(role), spec: menuPageSpec, system: MENU_SCAN_SYSTEM, content: menuScanContent({ imageBase64: menuBase64!, page: 1, pages: 1, tags: false, lang: 'en' }), ...limits });
      } else if (action === 'what_fits') {
        r = await time({
          api,
          model: model(role),
          spec: whatFitsSpec,
          system: WHAT_FITS_SYSTEM,
          content: whatFitsContent({ mode: 'max', calorieRoomKcal: 600, proteinGapG: 45, atOrOverMax: false, localHour: 15 }),
          ...limits,
        });
      } else if (action === 'swap') {
        const timed = await time<SwapResult>({ api, model: model(role), spec: swapSpec, system: SWAP_SYSTEM, content: swapContent(craving), ...limits });
        if (timed.value) swapOption = timed.value.options[0];
        r = timed;
      } else {
        r = await time({ api, model: model(role), spec: recipeSpec, system: RECIPE_SYSTEM, content: recipeContent(swapOption), ...limits });
      }
      runsFor.push(r);
      process.stdout.write(r.ok ? '.' : 'x');
    }
    process.stdout.write('\n');
    results.push({ action, model: model(role), runs: runsFor });
  }

  console.log('\naction        model                  ok    p50     p90     max     retried  target');
  for (const { action, model: m, runs: rs } of results) {
    const sorted = rs.map((r) => r.ms).sort((a, b) => a - b);
    const ok = rs.filter((r) => r.ok).length;
    const retried = rs.filter((r) => r.attempts > 1).length;
    const target = TARGET_MS[action];
    const p90 = percentile(sorted, 90);
    const verdict = target ? (p90 <= target ? `${target} ms: met at p90` : `${target} ms: MISSED at p90`) : 'none set';
    const fmt = (ms: number) => `${Math.round(ms)}ms`.padEnd(8);
    console.log(
      `${action.padEnd(14)}${m.padEnd(23)}${`${ok}/${rs.length}`.padEnd(6)}${fmt(percentile(sorted, 50))}${fmt(p90)}${fmt(sorted.at(-1) ?? Number.NaN)}${String(retried).padEnd(9)}${verdict}`,
    );
  }
  console.log('\nThese are Claude times only. Add network and Edge Function overhead (usually 100-400 ms) for what users feel.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
