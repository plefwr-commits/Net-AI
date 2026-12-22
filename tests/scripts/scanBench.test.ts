// The photo scan accuracy test's scoring (scripts/bench/scanBench.ts).

import {
  callDollars,
  callOf,
  calorieError,
  compareRows,
  type Dish,
  formatModels,
  formatReport,
  modelName,
  type ModelRow,
  onSharedMeals,
  pairedChange,
  parseCompareCsv,
  parseDishMetadata,
  pickSample,
  type ScanRow,
  summarize,
  verdict,
} from '../../scripts/bench/scanBench.ts';

const CSV = [
  'dish_1,300.5,193,12.4,28.2,18.6,ingr_1,soy sauce,3.4,1.8,0.02,0.17,0.28,ingr_2,brown rice,68,75.5,0.6,15.6,1.8',
  'dish_2,40,30,1,2,3,ingr_3,almonds,30,40,1,2,3',
  'not a row',
  'dish_3,abc,1,1,1,1',
].join('\n');

function dish(id: string, calories: number, massG = 300): Dish {
  return { id, calories, massG, proteinG: 20, fatG: 10, carbG: 30, ingredients: [] };
}

function row(dishId: string, truthCal: number, guessCal: number | null, extra: Partial<ScanRow> = {}): ScanRow {
  return {
    dishId,
    truth: { calories: truthCal, proteinG: 30 },
    top: guessCal === null ? null : { calories: guessCal, proteinG: 25 },
    others: [],
    confident: true,
    ms: 2000,
    attempts: 1,
    ...extra,
  };
}

describe('Nutrition5k ground truth', () => {
  it('reads dishes, their weighed numbers and ingredients, and skips bad rows', () => {
    const dishes = parseDishMetadata(CSV);
    expect(dishes.map((d) => d.id)).toEqual(['dish_1', 'dish_2']);
    expect(dishes[0]).toEqual({ id: 'dish_1', calories: 300.5, massG: 193, fatG: 12.4, carbG: 28.2, proteinG: 18.6, ingredients: ['soy sauce', 'brown rice'] });
  });

  it('picks the same spread-out sample of meal-sized test dishes every time', () => {
    const dishes = [dish('dish_d', 400), dish('dish_a', 500), dish('dish_c', 90), dish('dish_b', 600), dish('dish_e', 700, 50), dish('dish_f', 800), dish('dish_x', 450)];
    const test = new Set(['dish_a', 'dish_b', 'dish_c', 'dish_d', 'dish_e', 'dish_f']);
    // dish_c is a snack (90 kcal), dish_e weighs 50 g, dish_x is in the training split.
    expect(pickSample(dishes, test, 10).map((d) => d.id)).toEqual(['dish_a', 'dish_b', 'dish_d', 'dish_f']);
    expect(pickSample(dishes, test, 2).map((d) => d.id)).toEqual(['dish_a', 'dish_d']);
    expect(pickSample([...dishes].reverse(), test, 2).map((d) => d.id)).toEqual(['dish_a', 'dish_d']);
  });
});

describe('Scoring', () => {
  it('scores the first guess, counts failures and keeps the best of 3 apart', () => {
    const rows = [
      row('dish_1', 500, 550), // 10% over
      row('dish_2', 400, 300, { others: [{ calories: 380, proteinG: 30 }], confident: false }), // 25% under, best 5%
      row('dish_3', 600, null, { ms: 9000 }),
    ];
    const s = summarize(rows);
    expect(s).toMatchObject({ dishes: 3, scanned: 2, failed: 1, confidentShare: 0.5 });
    expect(s.calories.mae).toBe(75);
    expect(s.calories.mape).toBeCloseTo(0.175);
    expect(s.calories.bias).toBeCloseTo((0.1 - 0.25) / 2);
    expect(s.calories.within10).toBe(0.5);
    expect(s.calories.within20).toBe(0.5);
    expect(s.bestOfThreeMape).toBeCloseTo(0.075);
    expect(s.protein).toEqual({ mae: 5, within10g: 1 });
    expect(s.latency).toEqual({ p50: 2000, p90: 9000 });
  });

  it("reads another app's numbers and compares on the same photos only", () => {
    const other = parseCompareCsv('dish_id,calories,protein_g,photo\ndish_1,450,20,01.jpg\ndish_2,,,02.jpg\ndish_3,700,35,03.jpg\n');
    expect([...other.keys()]).toEqual(['dish_1', 'dish_3']);
    const { ours, theirs } = compareRows([row('dish_1', 500, 550), row('dish_2', 400, 300), row('dish_3', 600, null)], other);
    // dish_3 failed for us, so neither side counts it.
    expect(ours.map((r) => r.dishId)).toEqual(['dish_1']);
    expect(theirs[0].top).toEqual({ calories: 450, proteinG: 20 });
    expect(summarize(theirs).calories.mape).toBeCloseTo(0.1);
  });

  it('writes a report a person can read', () => {
    const text = formatReport('Net AI', summarize([row('dish_1', 500, 550), row('dish_2', 400, 300)]));
    expect(text).toContain('Net AI: 2 of 2 photos scanned (0 failed), sure on 100%');
    expect(text).toContain('off by 75 kcal on average (18%), under by 8% overall');
    expect(text).toContain('within 10 g: 100%');
    expect(text).toContain('2000 ms typical');
  });
});

describe('The same meals through several models', () => {
  const TODAY = 'claude-sonnet-5-5';
  const NEWER = 'claude-opus-5-6';
  const scan = (i: number, guessCal: number | null, extra: Partial<ModelRow> = {}): ModelRow => ({
    ...row(`dish_${i}`, 500, guessCal),
    dollars: 0.01,
    overLimit: false,
    ...extra,
  });
  /** 60 meals, each off by `points` percent give or take a wobble. */
  const meals = (points: number, wobble = 5) =>
    Array.from({ length: 60 }, (_, i) => scan(i, 500 * (1 + (points + (i % 2 ? wobble : -wobble)) / 100)));

  it('names and prices the models, and knows when it has no price', () => {
    expect(modelName(TODAY)).toBe('Sonnet 5.5');
    expect(modelName('something-else')).toBe('something-else');
    expect(callDollars(TODAY, 1_000_000, 100_000)).toBeCloseTo(3);
    expect(callDollars(NEWER, 1_000_000, 100_000)).toBeCloseTo(6);
    expect(callDollars('something-else', 1, 1)).toBeNull();
  });

  it('compares only the meals every working model scanned', () => {
    const shared = onSharedMeals([
      { model: TODAY, rows: [scan(0, 500), scan(1, 500), undefined], blocked: null },
      { model: NEWER, rows: [scan(0, 500), undefined, scan(2, 500)], blocked: null },
      { model: 'claude-sonnet-5-6', rows: [undefined, undefined, undefined], blocked: 'No.' },
    ]);
    expect(shared.map((r) => [r.model, r.rows.map((x) => x.dishId)])).toEqual([[TODAY, ['dish_0']], [NEWER, ['dish_0']]]);
    expect(onSharedMeals([])).toEqual([]);
  });

  it('calls a steady gain clear, a steady loss clear, and noise unclear', () => {
    const now = meals(25);
    const better = pairedChange(now, meals(15), calorieError);
    expect(better.mean).toBeCloseTo(-10);
    expect(callOf(better)).toBe('closer');
    expect(callOf(pairedChange(now, meals(35), calorieError))).toBe('further');
    // Half the meals 30 points better, half 28 worse: one point closer, which is luck.
    const noisy = now.map((r, i) => scan(i, r.top!.calories + (i % 4 < 2 ? -150 : 140)));
    expect(callOf(pairedChange(now, noisy, calorieError))).toBe('unclear');
  });

  it('gives the same range every time, leaves out failed scans, and never trusts a handful of meals', () => {
    const next = meals(15, 9);
    next[3] = scan(3, null);
    const change = pairedChange(meals(25), next, calorieError);
    expect(change.meals).toBe(59);
    expect(pairedChange(meals(25), next, calorieError)).toEqual(change);
    expect(callOf(pairedChange(meals(25).slice(0, 10), next.slice(0, 10), calorieError))).toBe('unclear');
    expect(callOf(pairedChange([], [], calorieError))).toBe('unclear');
  });

  it('says what the numbers mean', () => {
    expect(verdict('unclear', 'unclear')).toBe('No clear difference on these meals.');
    expect(verdict('closer', 'closer')).toBe('Clearly better on calories and protein.');
    expect(verdict('unclear', 'further')).toBe('Clearly worse on protein.');
    expect(verdict('closer', 'further')).toBe('Clearly better on calories, clearly worse on protein.');
  });

  it('writes one part per model and one per comparison', () => {
    const next = meals(15);
    next[0] = scan(0, 575, { dollars: 0.03, overLimit: true });
    const parts = formatModels(
      [
        { model: TODAY, rows: meals(25), blocked: null },
        { model: 'claude-sonnet-5-6', rows: meals(25).map(() => undefined), blocked: "This Claude account can't use this model." },
        { model: NEWER, rows: next, blocked: null },
      ],
      TODAY,
    ).split('\n\n');
    expect(parts).toHaveLength(4);
    expect(parts[0]).toContain('Sonnet 5.5 (in the app today), 60 meals');
    expect(parts[0]).toContain('Cost $10.00 for 1,000 scans');
    expect(parts[1]).toContain("Failed 0, past the app's limits 1");
    expect(parts[2]).toContain('Opus 5.6 against Sonnet 5.5, same 60 meals: Clearly better on calories.');
    expect(parts[2]).toContain('Protein error 0.0 g');
    expect(parts[3]).toBe("Sonnet 5.6: not tested. This Claude account can't use this model.");
  });
});
