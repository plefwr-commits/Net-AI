// Photo scan accuracy test: how close the app's photo scan gets to meals whose
// calories and protein were weighed, and (optionally) how another app such as
// Cal AI does on the same photos. Uses Nutrition5k (Google, CC BY 4.0): real
// cafeteria plates photographed from above, every ingredient weighed.
//
//   npm run bench:scan -- prepare --count 60   downloads the meals into .bench/scan (free)
//   ANTHROPIC_API_KEY=... npm run bench:scan -- run   scans each one (spends API credit)
//   npm run bench:scan -- report                     prints the report again
//
// `run` goes through the same callStructured(), prompt, schema, limits and
// model (CLAUDE_MODEL_VISION, or the default) as the scan-photo Edge Function,
// so what it measures is what users get. Options for run: --concurrency 4,
// --limit <n> (only the first n photos).
//
// To compare another app: AirDrop .bench/scan/photos to a phone, scan each in
// that app, and type its numbers into .bench/scan/compare.csv (made by prepare).
// `report` then shows both on the same photos.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import Anthropic from '@anthropic-ai/sdk';

import { photoScanSpec } from '../../supabase/functions/_shared/core/aiSchemas.ts';
import { callStructured, resolveModel } from '../../supabase/functions/_shared/claude.ts';
import { isUsableJpeg } from '../../supabase/functions/_shared/image.ts';
import { AI_CALL_LIMITS, PHOTO_SCAN_SYSTEM, photoScanContent } from '../../supabase/functions/_shared/prompts.ts';
import { compareRows, type Dish, formatReport, parseCompareCsv, parseDishMetadata, pickSample, type ScanRow, summarize } from './scanBench.ts';

const BUCKET = 'https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset';
const DIR = path.resolve('.bench/scan');
const PHOTOS = path.join(DIR, 'photos');
const SAMPLE = path.join(DIR, 'sample.json');
const COMPARE = path.join(DIR, 'compare.csv');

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

async function run(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    console.error('Set ANTHROPIC_API_KEY first. Every photo is one scan of API credit.');
    process.exit(1);
  }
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
const commands: Record<string, () => Promise<void> | void> = { prepare, run, report: () => report() };
if (!command || !commands[command]) {
  console.error('Usage: npm run bench:scan -- prepare|run|report');
  process.exit(1);
}
Promise.resolve(commands[command]()).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
