// The photo scan accuracy test's scoring (scripts/bench/scanBench.ts).

import { compareRows, type Dish, formatReport, parseCompareCsv, parseDishMetadata, pickSample, type ScanRow, summarize } from '../../scripts/bench/scanBench.ts';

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
