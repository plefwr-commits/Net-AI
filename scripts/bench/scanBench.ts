// The pure half of the photo scan accuracy test (scripts/bench/scan-accuracy.ts):
// reading Nutrition5k's weighed ground truth, picking a fixed sample of real
// meals, and scoring guesses against it. No network and no files here, so it
// is tested (tests/scripts/scanBench.test.ts).

/** One weighed dish from Nutrition5k (every number measured, not estimated). */
export interface Dish {
  id: string;
  calories: number;
  massG: number;
  proteinG: number;
  fatG: number;
  carbG: number;
  ingredients: string[];
}

/** Ingredient rows repeat after the 6 dish fields: id, name, grams, kcal, fat, carb, protein. */
const DISH_FIELDS = 6;
const INGREDIENT_FIELDS = 7;

/** Parses metadata/dish_metadata_cafe{1,2}.csv (no header row). Bad rows are skipped. */
export function parseDishMetadata(csv: string): Dish[] {
  const dishes: Dish[] = [];
  for (const line of csv.split(/\r?\n/)) {
    const f = line.split(',');
    if (f.length < DISH_FIELDS || !f[0].startsWith('dish_')) continue;
    const [calories, massG, fatG, carbG, proteinG] = f.slice(1, DISH_FIELDS).map(Number);
    if (![calories, massG, fatG, carbG, proteinG].every(Number.isFinite)) continue;
    const ingredients: string[] = [];
    for (let i = DISH_FIELDS; i + INGREDIENT_FIELDS <= f.length; i += INGREDIENT_FIELDS) {
      if (f[i + 1]) ingredients.push(f[i + 1].trim());
    }
    dishes.push({ id: f[0], calories, massG, proteinG, fatG, carbG, ingredients });
  }
  return dishes;
}

/** A dish that looks like a meal someone would log: not a few grams of one thing. */
export function isMealSized(dish: Dish): boolean {
  return dish.calories >= 150 && dish.calories <= 2500 && dish.massG >= 100;
}

/**
 * A fixed, spread-out sample: meal-sized test-split dishes sorted by id, then
 * every k-th one. The same inputs always give the same dishes, so runs compare.
 */
export function pickSample(dishes: readonly Dish[], testIds: ReadonlySet<string>, count: number): Dish[] {
  const pool = dishes
    .filter((d) => testIds.has(d.id) && isMealSized(d))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Nutrition5k scans some plates more than once as food is added; keep one per id.
  const unique = pool.filter((d, i) => i === 0 || d.id !== pool[i - 1].id);
  if (count >= unique.length) return unique;
  const step = unique.length / count;
  return Array.from({ length: count }, (_, i) => unique[Math.floor(i * step)]);
}

/** One scan's numbers, or null when the scan failed or found no food. */
export interface Guess {
  calories: number;
  proteinG: number;
}

export interface ScanRow {
  dishId: string;
  truth: { calories: number; proteinG: number };
  /** What the app would log: the first guess. */
  top: Guess | null;
  /** The other guesses the app shows when it isn't sure. */
  others: Guess[];
  confident: boolean;
  ms: number;
  attempts: number;
}

export interface Summary {
  dishes: number;
  scanned: number;
  failed: number;
  confidentShare: number;
  calories: { mae: number; mape: number; bias: number; within20: number; within10: number };
  protein: { mae: number; within10g: number };
  /** Mean % calorie error using the closest of the up-to-3 guesses (what a careful tap gets). */
  bestOfThreeMape: number;
  latency: { p50: number; p90: number };
}

const pct = (pred: number, truth: number) => Math.abs(pred - truth) / truth;
const mean = (xs: number[]) => (xs.length === 0 ? Number.NaN : xs.reduce((a, b) => a + b, 0) / xs.length);
const share = (flags: boolean[]) => (flags.length === 0 ? Number.NaN : flags.filter(Boolean).length / flags.length);

export function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return Number.NaN;
  const i = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, i)];
}

export function summarize(rows: readonly ScanRow[]): Summary {
  const ok = rows.filter((r): r is ScanRow & { top: Guess } => r.top !== null);
  const calErr = ok.map((r) => pct(r.top.calories, r.truth.calories));
  const best = ok.map((r) => Math.min(...[r.top, ...r.others].map((g) => pct(g.calories, r.truth.calories))));
  return {
    dishes: rows.length,
    scanned: ok.length,
    failed: rows.length - ok.length,
    confidentShare: share(ok.map((r) => r.confident)),
    calories: {
      mae: mean(ok.map((r) => Math.abs(r.top.calories - r.truth.calories))),
      mape: mean(calErr),
      bias: mean(ok.map((r) => (r.top.calories - r.truth.calories) / r.truth.calories)),
      within20: share(calErr.map((e) => e <= 0.2)),
      within10: share(calErr.map((e) => e <= 0.1)),
    },
    protein: {
      mae: mean(ok.map((r) => Math.abs(r.top.proteinG - r.truth.proteinG))),
      within10g: share(ok.map((r) => Math.abs(r.top.proteinG - r.truth.proteinG) <= 10)),
    },
    bestOfThreeMape: mean(best),
    latency: { p50: percentile(rows.map((r) => r.ms), 50), p90: percentile(rows.map((r) => r.ms), 90) },
  };
}

/**
 * Another app's numbers for the same photos, typed in by hand:
 * `dish_id,calories,protein_g` with a header row. Blank numbers are skipped.
 */
export function parseCompareCsv(csv: string): Map<string, Guess> {
  const out = new Map<string, Guess>();
  for (const line of csv.split(/\r?\n/).slice(1)) {
    const [id, cal, protein] = line.split(',').map((s) => s.trim());
    if (!id?.startsWith('dish_') || cal === undefined || cal === '' || protein === undefined || protein === '') continue;
    const calories = Number(cal);
    const proteinG = Number(protein);
    if (Number.isFinite(calories) && Number.isFinite(proteinG)) out.set(id, { calories, proteinG });
  }
  return out;
}

/** Rows for the other app, on only the dishes it has numbers for (latency unknown). */
export function compareRows(rows: readonly ScanRow[], other: ReadonlyMap<string, Guess>): { ours: ScanRow[]; theirs: ScanRow[] } {
  const both = rows.filter((r) => r.top !== null && other.has(r.dishId));
  return {
    ours: both,
    theirs: both.map((r) => ({ ...r, top: other.get(r.dishId)!, others: [], confident: true, ms: Number.NaN, attempts: 1 })),
  };
}

const p = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : 'n/a');
const n = (x: number, unit: string) => (Number.isFinite(x) ? `${Math.round(x)} ${unit}` : 'n/a');

/** A plain-text report a person can read. */
export function formatReport(label: string, s: Summary): string {
  return [
    `${label}: ${s.scanned} of ${s.dishes} photos scanned (${s.failed} failed), sure on ${p(s.confidentShare)}`,
    `  Calories  off by ${n(s.calories.mae, 'kcal')} on average (${p(s.calories.mape)}), ${s.calories.bias >= 0 ? 'over' : 'under'} by ${p(Math.abs(s.calories.bias))} overall`,
    `            within 10%: ${p(s.calories.within10)}   within 20%: ${p(s.calories.within20)}   best of 3 guesses: ${p(s.bestOfThreeMape)} off`,
    `  Protein   off by ${n(s.protein.mae, 'g')} on average, within 10 g: ${p(s.protein.within10g)}`,
    Number.isFinite(s.latency.p50) ? `  Speed     ${n(s.latency.p50, 'ms')} typical, ${n(s.latency.p90, 'ms')} slow (Claude only)` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// ---------- The same meals through several models ----------

/** US dollars per million tokens (input, output), from Anthropic's price list in December 2026. */
export const MODEL_PRICES: Readonly<Record<string, readonly [input: number, output: number]>> = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-5': [2, 10],
  'claude-sonnet-5-6': [2, 10],
  'claude-opus-5-5': [4, 20],
  'claude-opus-5-6': [4, 20],
};

/** What one call cost, or null for a model that isn't in the price list. */
export function callDollars(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = MODEL_PRICES[model];
  return price ? (inputTokens * price[0] + outputTokens * price[1]) / 1_000_000 : null;
}

/** "claude-sonnet-5-5" reads as "Sonnet 5.5". Anything unexpected stays as it is. */
export function modelName(id: string): string {
  const m = /^claude-([a-z]+)-(\d+)-(\d+)$/.exec(id);
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}` : id;
}

export interface ModelRow extends ScanRow {
  /** Every attempt of this scan together. Null when the price isn't known. */
  dollars: number | null;
  /** The answer came, but longer or slower than the app allows today. */
  overLimit: boolean;
}

export interface ModelRun {
  model: string;
  /** One per meal, in the same order for every model. Undefined: never scanned (stopped early). */
  rows: (ModelRow | undefined)[];
  /** Why this model couldn't be used at all, in plain words. */
  blocked: string | null;
}

/** Only the meals every working model scanned, so nobody gets an easier set. */
export function onSharedMeals(runs: readonly ModelRun[]): { model: string; rows: ModelRow[] }[] {
  const working = runs.filter((r) => !r.blocked);
  const meals = working[0]?.rows.map((_, i) => i).filter((i) => working.every((r) => r.rows[i])) ?? [];
  return working.map((r) => ({ model: r.model, rows: meals.map((i) => r.rows[i]!) }));
}

/** How much a model's error changed on the same meals. Below zero is closer to the scale. */
export interface Change {
  mean: number;
  /** Where the real difference very likely sits (95 times in 100). */
  low: number;
  high: number;
  meals: number;
}

/** A small seeded random source, so the same results always give the same report. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RESAMPLES = 4000;

/**
 * Compares two models meal by meal, on the meals both could read. The range comes
 * from redrawing the meals thousands of times (a paired bootstrap): if it
 * includes zero, the difference could be luck.
 */
export function pairedChange(now: readonly ScanRow[], next: readonly ScanRow[], error: (row: ScanRow & { top: Guess }) => number): Change {
  const diffs: number[] = [];
  now.forEach((a, i) => {
    const b = next[i];
    if (a.top && b?.top) diffs.push(error(b as ScanRow & { top: Guess }) - error(a as ScanRow & { top: Guess }));
  });
  if (diffs.length === 0) return { mean: Number.NaN, low: Number.NaN, high: Number.NaN, meals: 0 };
  const random = seeded(diffs.length);
  const means = Array.from({ length: RESAMPLES }, () => {
    let sum = 0;
    for (let i = 0; i < diffs.length; i++) sum += diffs[Math.floor(random() * diffs.length)];
    return sum / diffs.length;
  });
  return { mean: mean(diffs), low: percentile(means, 2.5), high: percentile(means, 97.5), meals: diffs.length };
}

/** Percentage points of calorie error. */
export const calorieError = (row: ScanRow & { top: Guess }) => pct(row.top.calories, row.truth.calories) * 100;
/** Grams of protein error. */
export const proteinError = (row: ScanRow & { top: Guess }) => Math.abs(row.top.proteinG - row.truth.proteinG);

export type Call = 'closer' | 'further' | 'unclear';

/** Too few meals say nothing, however good they look. */
const LEAST_MEALS = 20;

export function callOf(change: Change): Call {
  if (change.meals < LEAST_MEALS) return 'unclear';
  if (change.high < 0) return 'closer';
  return change.low > 0 ? 'further' : 'unclear';
}

export function verdict(calories: Call, protein: Call): string {
  if (calories === 'unclear' && protein === 'unclear') return 'No clear difference on these meals.';
  const better = [calories === 'closer' && 'calories', protein === 'closer' && 'protein'].filter(Boolean).join(' and ');
  const worse = [calories === 'further' && 'calories', protein === 'further' && 'protein'].filter(Boolean).join(' and ');
  if (better && worse) return `Clearly better on ${better}, clearly worse on ${worse}.`;
  return better ? `Clearly better on ${better}.` : `Clearly worse on ${worse}.`;
}

const seconds = (ms: number) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(1)} s` : 'n/a');
const signed = (x: number) => (Math.abs(x) < 0.05 ? '0.0' : `${x > 0 ? '+' : '-'}${Math.abs(x).toFixed(1)}`);
const changeLine = (label: string, c: Change, unit: string) =>
  `  ${label} error ${signed(c.mean)} ${unit} (likely between ${signed(c.low)} and ${signed(c.high)})`;

/** The plain-text report: a block per model, then each newer one against today's. */
export function formatModels(runs: readonly ModelRun[], todaysModel: string): string {
  const shared = onSharedMeals(runs);
  const label = (id: string) => `${modelName(id)}${id === todaysModel ? ' (in the app today)' : ''}`;
  const blocks = shared.map(({ model, rows }) => {
    const s = summarize(rows);
    const costs = rows.map((r) => r.dollars);
    const cost = costs.length > 0 && costs.every((d) => d !== null) ? `$${(mean(costs as number[]) * 1000).toFixed(2)}` : 'n/a';
    return [
      `${label(model)}, ${s.dishes} meals`,
      `  Calories off by ${p(s.calories.mape)} on average, within 20% on ${p(s.calories.within20)} of meals`,
      `  Protein off by ${n(s.protein.mae, 'g')} on average`,
      `  Time ${seconds(s.latency.p50)} typical, ${seconds(s.latency.p90)} slow`,
      `  Cost ${cost} for 1,000 scans`,
      `  Failed ${s.failed}, past the app's limits ${rows.filter((r) => r.overLimit).length}`,
    ].join('\n');
  });

  const now = shared.find((r) => r.model === todaysModel);
  for (const next of now ? shared.filter((r) => r !== now) : []) {
    const calories = pairedChange(now!.rows, next.rows, calorieError);
    const protein = pairedChange(now!.rows, next.rows, proteinError);
    blocks.push(
      [
        `${modelName(next.model)} against ${modelName(todaysModel)}, same ${calories.meals} meals: ${verdict(callOf(calories), callOf(protein))}`,
        changeLine('Calorie', calories, 'points'),
        changeLine('Protein', protein, 'g'),
        '  Below zero is closer to the scale. A range that crosses zero could be luck.',
      ].join('\n'),
    );
  }
  for (const run of runs) if (run.blocked) blocks.push(`${label(run.model)}: not tested. ${run.blocked}`);
  return blocks.join('\n\n');
}
