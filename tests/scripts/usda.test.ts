import { buildFoods, COMMON_FOODS, foodsToSql, parseCsvLine, portionLabel, rowsToObjects, searchRank } from '../../scripts/foods/usda.ts';

describe('USDA CSV parsing', () => {
  it('splits quoted fields with commas and doubled quotes', () => {
    expect(parseCsvLine('"1","Beef, ground ""lean""","",3.5')).toEqual(['1', 'Beef, ground "lean"', '', '3.5']);
  });

  it('builds portion labels from amount, unit and modifier', () => {
    const units = new Map([['1000', 'cup']]);
    expect(portionLabel({ amount: '1', measure_unit_id: '9999', portion_description: '', modifier: 'cup, chopped', gram_weight: '150' }, units)).toBe(
      '1 cup, chopped',
    );
    expect(portionLabel({ amount: '0.5', measure_unit_id: '1000', portion_description: '', modifier: '', gram_weight: '120' }, units)).toBe(
      '0.5 cup',
    );
    expect(portionLabel({ amount: '1', measure_unit_id: '9999', portion_description: '', modifier: '', gram_weight: '10' }, units)).toBeNull();
    expect(portionLabel({ amount: '1', measure_unit_id: '9999', portion_description: '', modifier: 'slice', gram_weight: '0' }, units)).toBeNull();
  });
});

describe('building foods rows', () => {
  const foods = rowsToObjects([
    '"fdc_id","data_type","description","food_category_id","publication_date"',
    '"1","sr_legacy_food","Bananas, raw","9","2019-04-01"',
    '"2","sr_legacy_food","Babyfood, banana","3","2019-04-01"',
    '"3","sr_legacy_food","Mystery, no energy","9","2019-04-01"',
    '"4","sr_legacy_food","Tea, brewed","14","2019-04-01"',
  ]);
  const nutrients = new Map([
    ['1', new Map([['1008', 89], ['1003', 1.09]])],
    ['2', new Map([['1008', 91], ['1003', 1]])],
    ['3', new Map([['1003', 4]])],
    ['4', new Map([['2047', 1.2], ['1003', 0]])],
  ]);
  const portions = rowsToObjects([
    '"id","fdc_id","seq_num","amount","measure_unit_id","portion_description","modifier","gram_weight"',
    '"10","1","2","1","9999","","cup, sliced","150"',
    '"11","1","1","1","9999","","medium (7"" to 7-7/8"" long)","118"',
  ]);

  it('keeps foods with energy and protein, skipping baby foods', () => {
    const rows = buildFoods({ foods, nutrients, portions, unitNames: new Map() });
    expect(rows.map((r) => r.name)).toEqual(['Bananas, raw', 'Tea, brewed']);
    expect(rows[0]).toEqual({
      id: 1,
      name: 'Bananas, raw',
      kcalPer100g: 89,
      proteinGPer100g: 1.1,
      portions: [
        { label: '1 medium (7" to 7-7/8" long)', grams: 118 },
        { label: '1 cup, sliced', grams: 150 },
        { label: '100 g', grams: 100 },
      ],
      searchRank: 0,
      searchText: 'bananas, raw',
    });
    expect(rows[1]).toMatchObject({ kcalPer100g: 1.2, portions: [{ label: '100 g', grams: 100 }] });
  });

  it('gives everyday foods a friendly name, the words people type, and the top spot', () => {
    const rows = buildFoods({
      foods: rowsToObjects([
        '"fdc_id","data_type","description","food_category_id","publication_date"',
        '"173905","sr_legacy_food","Cereals, oats, regular and quick, unenriched, cooked with water (includes boiling and microwaving), without salt","8","2019-04-01"',
      ]),
      nutrients: new Map([['173905', new Map([['1008', 71], ['1003', 2.5]])]]),
      portions: [],
      unitNames: new Map(),
    });
    expect(rows[0]).toMatchObject({ name: 'Oatmeal, cooked with water', searchRank: -1 });
    expect(rows[0].searchText).toContain('oatmeal');
    expect(rows[0].searchText).toContain('cereals, oats');
    expect(Object.keys(COMMON_FOODS).length).toBeGreaterThan(40);
  });

  it('ranks whole foods before prepared, restaurant and branded, and unusual forms later', () => {
    expect(searchRank('9', 'Bananas, raw')).toBe(0);
    expect(searchRank('18', 'Bread, white')).toBe(1);
    expect(searchRank('25', "APPLEBEE'S, chili")).toBe(2);
    expect(searchRank('9', 'Bananas, dehydrated, or banana powder')).toBe(1);
  });

  it('writes idempotent, safely quoted SQL', () => {
    const sql = foodsToSql(
      [
        {
          id: 9,
          name: "Kellogg's cereal",
          kcalPer100g: 380,
          proteinGPer100g: 7,
          portions: [{ label: '1 cup', grams: 30 }],
          searchRank: 1,
          searchText: "kellogg's cereal",
        },
      ],
      '-- header',
    );
    expect(sql).toContain(
      "(9, 'Kellogg''s cereal', 380, 7, '[{\"label\":\"1 cup\",\"grams\":30}]'::jsonb, 'usda_sr_legacy', 1, 'kellogg''s cereal')",
    );
    expect(sql).toContain('on conflict (id) do nothing;');
  });
});
