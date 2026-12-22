// Photo scan accuracy test: how close the app's photo scan gets to meals whose
// calories and protein were weighed, and (optionally) how another app such as
// Cal AI does on the same photos. Uses Nutrition5k (Google, CC BY 4.0): real
// cafeteria plates photographed from above, every ingredient weighed.
//
//   npm run bench:scan -- prepare --count 60   downloads the meals into .bench/scan (free)
//   ANTHROPIC_API_KEY=... npm run bench:scan -- run   scans each one (spends API credit)
//   npm run bench:scan -- report                     prints the report again
//   ANTHROPIC_API_KEY=... npm run bench:scan -- models   the same meals through several models
//
// `run` goes through the same callStructured(), prompt, schema, limits and
// model (CLAUDE_MODEL_VISION, or the default) as the scan-photo Edge Function,
// so what it measures is what users get. Options for run: --concurrency 4,
// --limit <n> (only the first n photos).
//
// `models` answers "would a newer model read plates better?". It sends every meal
// to today's model and two newer ones, or to --models a,b,c. Each gets more room
// than the app allows, so a wordy or slow model shows up as "past the app's
// limits" and not as a bad reader. It stops at --max-dollars (4 by default).
//
// To compare another app: AirDrop .bench/scan/photos to a phone, scan each in
// that app, and type its numbers into .bench/scan/compare.csv (made by prepare).
// `report` then shows both on the same photos.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import Anthropic from '@anthropic-ai/sdk';

import { photoScanSpec } from '../../supabase/functions/_shared/core/aiSchemas.ts';
import { callStructured, type ClaudeMessagesApi, resolveModel } from '../../supabase/functions/_shared/claude.ts';
import { isUsableJpeg } from '../../supabase/functions/_shared/image.ts';
import { AI_CALL_LIMITS, PHOTO_SCAN_SYSTEM, photoScanContent } from '../../supabase/functions/_shared/prompts.ts';
import {
  callDollars,
  compareRows,
  type Dish,
  formatModels,
  formatReport,
  modelName,
  type ModelRun,
  parseCompareCsv,
  parseDishMetadata,
  pickSample,
  type ScanRow,
  summarize,
} from './scanBench.ts';

const BUCKET = 'https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset';
const DIR = path.resolve('.bench/scan');
const PHOTOS = path.join(DIR, 'photos');
const SAMPLE = path.join(DIR, 'sample.json');
const COMPARE = path.join(DIR, 'compare.csv');
/** `models` leaves its report here for the GitHub workflow to show. */
const MODELS_REPORT = path.join(DIR, 'models-report.txt');

interface JimpImage {
  bitmap: { width: number; height: number };
  scaleToFit(w: number, h: number): JimpImage;
  quality(q: number): JimpImage;
  getBufferAsync(mime: string): Promise<Buffer>;
}
const Jimp = createRequire(import.meta.url)('jimp-compact') as { read(data: Buffer): Promise<JimpImage>; MIME_JPEG: string };

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function download(url: string): Promise<Buffer | null> {
  const res = await fetch(url);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

async function text(url: string): Promise<string> {
  const body = await download(url);
  if (!body) throw new Error(`Couldn't download ${url}`);
  return body.toString('utf8');
}

interface SampleEntry extends Dish {
  file: string;
}

async function prepare(): Promise<void> {
  const count = Math.max(1, Number(arg('count') ?? 60));
  console.log('Reading Nutrition5k ground truth...');
  const [cafe1, cafe2, testIds] = await Promise.all([
    text(`${BUCKET}/metadata/dish_metadata_cafe1.csv`),
    text(`${BUCKET}/metadata/dish_metadata_cafe2.csv`),
    text(`${BUCKET}/dish_ids/splits/rgb_test_ids.txt`),
  ]);
  const dishes = [...parseDishMetadata(cafe1), ...parseDishMetadata(cafe2)];
  const ids = new Set(testIds.split(/\s+/).filter(Boolean));
  // Ask for extra: a few dishes in the split have no overhead photo.
  const candidates = pickSample(dishes, ids, Math.ceil(count * 1.5));
  fs.mkdirSync(PHOTOS, { recursive: true });

  const sample: SampleEntry[] = [];
  for (const dish of candidates) {
    if (sample.length >= count) break;
    const png = await download(`${BUCKET}/imagery/realsense_overhead/${dish.id}/rgb.png`);
    if (!png) continue;
    // The app sends a JPEG at most 1024 px on its longest side.
    const image = await Jimp.read(png);
    if (Math.max(image.bitmap.width, image.bitmap.height) > 1024) image.scaleToFit(1024, 1024);
    const jpeg = await image.quality(85).getBufferAsync(Jimp.MIME_JPEG);
    const file = `${String(sample.length + 1).padStart(2, '0')}_${dish.id}.jpg`;
    fs.writeFileSync(path.join(PHOTOS, file), jpeg);
    sample.push({ ...dish, file });
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  fs.writeFileSync(SAMPLE, JSON.stringify(sample, null, 2));
  if (!fs.existsSync(COMPARE)) {
    fs.writeFileSync(COMPARE, ['dish_id,calories,protein_g,photo', ...sample.map((d) => `${d.id},,,${d.file}`)].join('\n') + '\n');
  }
  console.log(`${sample.length} meals in ${path.relative(process.cwd(), PHOTOS)} (${Math.round(sample.reduce((a, d) => a + d.calories, 0) / sample.length)} kcal on average).`);
}

function readSample(): SampleEntry[] {
  if (!fs.existsSync(SAMPLE)) throw new Error('Run `npm run bench:scan -- prepare` first.');
  return JSON.parse(fs.readFileSync(SAMPLE, 'utf8')) as SampleEntry[];
}

const resultsFile = (model: string) => path.join(DIR, `results-${model}.json`);

function needKey(): void {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return;
  throw new Error('Set ANTHROPIC_API_KEY first. Every photo is one scan of API credit.');
}

async function run(): Promise<void> {
  needKey();
  const limit = Number(arg('limit') ?? Number.POSITIVE_INFINITY);
  const sample = readSample().slice(0, limit);
  const concurrency = Math.max(1, Number(arg('concurrency') ?? 4));
  const model = resolveModel('vision', (name) => process.env[name]);
  const api = new Anthropic().beta.messages;
  console.log(`Scanning ${sample.length} meals on ${model}...`);

  const rows: ScanRow[] = new Array(sample.length);
  let next = 0;
  async function worker() {
    while (next < sample.length) {
      const i = next++;
      const dish = sample[i];
      const image = fs.readFileSync(path.join(PHOTOS, dish.file)).toString('base64');
      const truth = { calories: dish.calories, proteinG: dish.proteinG };
      if (!isUsableJpeg(image)) {
        rows[i] = { dishId: dish.id, truth, top: null, others: [], confident: false, ms: 0, attempts: 0 };
        continue;
      }
      const start = performance.now();
      const result = await callStructured({ api, model, spec: photoScanSpec, system: PHOTO_SCAN_SYSTEM, content: photoScanContent(image), ...AI_CALL_LIMITS.photo_scan });
      const ms = performance.now() - start;
      const guesses = result.ok ? result.value.guesses.map((g) => ({ calories: g.calories, proteinG: g.protein_g })) : [];
      rows[i] = {
        dishId: dish.id,
        truth,
        top: guesses[0] ?? null,
        others: guesses.slice(1),
        confident: result.ok && result.value.confident,
        ms,
        attempts: result.attempts,
      };
      process.stdout.write(guesses[0] ? '.' : 'x');
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, sample.length) }, worker));
  process.stdout.write('\n');
  fs.writeFileSync(resultsFile(model), JSON.stringify({ model, ranAt: new Date().toISOString(), rows }, null, 2));
  report(model);
}

/** The newer models worth trying against today's. */
const CHALLENGERS = ['claude-sonnet-5-6', 'claude-opus-5-6'];
/** More than the prompt, the schema and a photo ever take. */
const MOST_INPUT_TOKENS = 4000;
/** Room for a model that thinks longer than the app allows today. */
const WIDE_LIMITS = { maxTokens: 4000, timeoutMs: 30_000 };
/** Busy answers (too many requests, overloaded) wait and try again: they say nothing about the model. */
const BUSY = new Set([429, 529]);
const BUSY_TRIES = 6;

interface ApiFailure {
  status?: number;
  message?: string;
  headers?: { get?(name: string): string | null };
}

/** Why no call to this model can work, in plain words, or null when it's a one-off. */
function blockedReason({ status, message = '' }: ApiFailure): string | null {
  if (/credit balance/i.test(message)) return 'The Claude account has no API credit.';
  if (status === 401) return 'The API key was refused.';
  if (status === 403 || status === 404) return "This Claude account can't use this model.";
  return status === 400 ? "Claude refused the request (error 400). The run's log has the details." : null;
}

interface Meter {
  ms: number;
  slowest: number;
  outputTokens: number;
  dollars: number | null;
  blocked: string | null;
  /** The API's own words, for the log. */
  detail: string;
}

/** The real API, keeping count of the time and money one scan takes. */
function metered(api: ClaudeMessagesApi, model: string, meter: Meter): ClaudeMessagesApi {
  return {
    async create(body, options) {
      for (let attempt = 1; ; attempt++) {
        const start = performance.now();
        const clock = () => {
          const ms = performance.now() - start;
          meter.ms += ms;
          meter.slowest = Math.max(meter.slowest, ms);
        };
        try {
          const message = await api.create(body, options);
          clock();
          const { input_tokens: input, output_tokens: output } = message.usage;
          const dollars = callDollars(model, input, output);
          meter.outputTokens = Math.max(meter.outputTokens, output);
          meter.dollars = meter.dollars === null || dollars === null ? null : meter.dollars + dollars;
          return message;
        } catch (error) {
          const failure = error as ApiFailure;
          if (BUSY.has(failure.status ?? 0) && attempt < BUSY_TRIES) {
            const wait = Number(failure.headers?.get?.('retry-after')) || attempt * 5;
            await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 60) * 1000));
            continue;
          }
          clock();
          meter.blocked = blockedReason(failure);
          meter.detail = failure.message ?? '';
          throw error;
        }
      }
    },
  };
}

async function models(): Promise<void> {
  needKey();
  const today = resolveModel('vision', (name) => process.env[name]);
  const ids = [...new Set(arg('models')?.split(',').map((id) => id.trim()).filter(Boolean) ?? [today, ...CHALLENGERS])];
  const unpriced = ids.filter((id) => callDollars(id, 0, 0) === null);
  if (unpriced.length > 0) throw new Error(`Add ${unpriced.join(', ')} to MODEL_PRICES first, so the spending limit works.`);
  const sample = readSample().slice(0, Number(arg('limit') ?? Number.POSITIVE_INFINITY));
  const maxDollars = Number(arg('max-dollars') ?? 4);
  if (!(maxDollars > 0)) throw new Error('--max-dollars needs a number above 0.');
  const concurrency = Math.max(1, Number(arg('concurrency') ?? 6));
  const api = new Anthropic().beta.messages;
  const runs: ModelRun[] = ids.map((model) => ({ model, rows: new Array(sample.length).fill(undefined), blocked: null }));
  console.log(`Scanning ${sample.length} meals on ${ids.map(modelName).join(', ')}, up to $${maxDollars}...`);

  // Meal by meal, so stopping early still leaves whole meals to compare.
  const jobs = sample.flatMap((dish, i) => runs.map((run) => ({ dish, i, run })));
  let next = 0;
  let spent = 0;
  let inFlight = 0;
  // The most one scan can cost: two full-length answers on the dearest model.
  const dearest = Math.max(...ids.map((id) => 2 * callDollars(id, MOST_INPUT_TOKENS, WIDE_LIMITS.maxTokens)!));
  async function worker() {
    // Scans under way count at their worst, so the limit holds whatever comes back.
    while (next < jobs.length && spent + (inFlight + 1) * dearest <= maxDollars) {
      const { dish, i, run } = jobs[next++];
      if (run.blocked) continue;
      inFlight++;
      const image = fs.readFileSync(path.join(PHOTOS, dish.file)).toString('base64');
      const meter: Meter = { ms: 0, slowest: 0, outputTokens: 0, dollars: 0, blocked: null, detail: '' };
      const result = await callStructured({
        api: metered(api, run.model, meter),
        model: run.model,
        spec: photoScanSpec,
        system: PHOTO_SCAN_SYSTEM,
        content: photoScanContent(image),
        ...WIDE_LIMITS,
      });
      spent += meter.dollars ?? 0;
      inFlight--;
      if (meter.blocked) {
        if (!run.blocked) console.error(`\n${modelName(run.model)}: ${meter.detail}`);
        run.blocked = meter.blocked;
        continue;
      }
      // An answer another model stepped in to give isn't this model's answer.
      const own = result.ok && result.model.startsWith(run.model);
      const [top = null, ...others] = own ? result.value.guesses.map((g) => ({ calories: g.calories, proteinG: g.protein_g })) : [];
      run.rows[i] = {
        dishId: dish.id,
        truth: { calories: dish.calories, proteinG: dish.proteinG },
        top,
        others,
        confident: own && result.value.confident,
        ms: meter.ms,
        attempts: result.attempts,
        dollars: meter.dollars,
        overLimit: meter.outputTokens > AI_CALL_LIMITS.photo_scan.maxTokens || meter.slowest > AI_CALL_LIMITS.photo_scan.timeoutMs,
      };
      process.stdout.write(top ? '.' : 'x');
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  process.stdout.write('\n');

  if (runs.every((run) => run.blocked)) throw new Error(`Nothing was scanned. ${runs[0].blocked}`);
  const early = next < jobs.length ? ' It stopped early at the spending limit.' : '';
  const text = `${formatModels(runs, today)}\n\nThis test used about $${spent.toFixed(2)} of Claude credit.${early}`;
  fs.writeFileSync(path.join(DIR, 'models.json'), JSON.stringify({ ranAt: new Date().toISOString(), spent, runs }, null, 2));
  fs.writeFileSync(MODELS_REPORT, `${text}\n`);
  console.log(`\n${text}`);
}

function report(model = resolveModel('vision', (name) => process.env[name])): void {
  const file = resultsFile(model);
  if (!fs.existsSync(file)) throw new Error(`No results for ${model} yet. Run \`npm run bench:scan -- run\`.`);
  const { rows, ranAt } = JSON.parse(fs.readFileSync(file, 'utf8')) as { rows: ScanRow[]; ranAt: string };
  console.log(`\nNet AI photo scan (${model}, ${ranAt.slice(0, 10)}) against weighed meals:\n`);
  console.log(formatReport('Net AI', summarize(rows)));

  const other = fs.existsSync(COMPARE) ? parseCompareCsv(fs.readFileSync(COMPARE, 'utf8')) : new Map();
  if (other.size > 0) {
    const { ours, theirs } = compareRows(rows, other);
    console.log(`\nOn the ${ours.length} photos that also have the other app's numbers (compare.csv):\n`);
    console.log(formatReport('Net AI', summarize(ours)));
    console.log(formatReport('Other app', summarize(theirs)));
  } else {
    console.log('\nTo compare with Cal AI or another app, fill in .bench/scan/compare.csv and run `npm run bench:scan -- report`.');
  }
}

const command = process.argv[2];
const commands: Record<string, () => Promise<void> | void> = { prepare, run, models, report: () => report() };
if (!command || !commands[command]) {
  console.error('Usage: npm run bench:scan -- prepare|run|models|report');
  process.exit(1);
}
Promise.resolve(commands[command]()).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  // On GitHub, the reason also shows on the run's page.
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Scan accuracy::${message}` : message);
  process.exit(1);
});
