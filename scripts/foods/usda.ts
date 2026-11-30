// Pure helpers for turning USDA FoodData Central (SR Legacy) CSVs into rows
// for the foods table. Used by scripts/build-foods.ts; tested on fixtures.

export interface FoodRow {
  id: number;
  name: string;
  kcalPer100g: number;
  proteinGPer100g: number;
  /** Household portions, default first, then "100 g". */
  portions: Array<{ label: string; grams: number }>;
  /** Lower sorts first in search: everyday foods, whole foods, prepared, then restaurant and branded. */
  searchRank: number;
  /** What search matches against: the name, the USDA name and everyday words. */
  searchText: string;
}

/**
 * Everyday foods people search for by plain names. They get a friendly name,
 * the words people actually type, and the top of the results.
 */
export const COMMON_FOODS: Record<string, { name: string; aliases: string }> = {
  '171477': { name: 'Chicken breast, roasted', aliases: 'chicken breast grilled chicken roasted chicken' },
  '172388': { name: 'Chicken thigh, roasted', aliases: 'chicken thigh' },
  '173424': { name: 'Egg, hard-boiled', aliases: 'eggs boiled egg hard boiled' },
  '172187': { name: 'Eggs, scrambled', aliases: 'egg scrambled eggs' },
  '173423': { name: 'Egg, fried', aliases: 'eggs fried egg' },
  '171287': { name: 'Egg, whole, raw', aliases: 'eggs' },
  '173905': { name: 'Oatmeal, cooked with water', aliases: 'oatmeal porridge oats' },
  '168878': { name: 'White rice, cooked', aliases: 'white rice rice' },
  '169704': { name: 'Brown rice, cooked', aliases: 'brown rice rice' },
  '171265': { name: 'Milk, whole', aliases: 'whole milk milk' },
  '171267': { name: 'Milk, 2%', aliases: '2% milk milk reduced fat' },
  '171269': { name: 'Milk, skim', aliases: 'skim milk nonfat milk fat free milk' },
  '172688': { name: 'Bread, whole wheat', aliases: 'whole wheat bread toast' },
  '174924': { name: 'Bread, white', aliases: 'white bread toast' },
  '169737': { name: 'Pasta, cooked', aliases: 'pasta spaghetti noodles penne' },
  '175168': { name: 'Salmon, baked', aliases: 'salmon baked salmon' },
  '173709': { name: 'Tuna, canned in water', aliases: 'tuna canned tuna' },
  '174032': { name: 'Ground beef, 85% lean, cooked', aliases: 'ground beef hamburger burger patty' },
  '168634': { name: 'Sirloin steak, lean, cooked', aliases: 'steak sirloin' },
  '170093': { name: 'Baked potato', aliases: 'baked potato potato' },
  '168483': { name: 'Sweet potato, baked', aliases: 'sweet potato' },
  '170894': { name: 'Greek yogurt, plain, nonfat', aliases: 'greek yogurt' },
  '173414': { name: 'Cheese, cheddar', aliases: 'cheddar cheese' },
  '172182': { name: 'Cottage cheese, 2%', aliases: 'cottage cheese' },
  '172448': { name: 'Tofu, firm', aliases: 'tofu' },
  '173735': { name: 'Black beans, cooked', aliases: 'black beans beans' },
  '172470': { name: 'Peanut butter', aliases: 'peanut butter' },
  '171705': { name: 'Avocado', aliases: 'avocado avocados' },
  '171688': { name: 'Apple, with skin', aliases: 'apple apples' },
  '173944': { name: 'Banana', aliases: 'banana bananas' },
  '169967': { name: 'Broccoli, cooked', aliases: 'broccoli' },
  '170317': { name: 'Cheese pizza', aliases: 'pizza cheese pizza' },
  '170567': { name: 'Almonds', aliases: 'almonds almond' },
  '167762': { name: 'Strawberries', aliases: 'strawberries strawberry' },
  '171711': { name: 'Blueberries', aliases: 'blueberries blueberry' },
  '169097': { name: 'Orange', aliases: 'orange oranges' },
  '168462': { name: 'Spinach, raw', aliases: 'spinach' },
  '170393': { name: 'Carrots, raw', aliases: 'carrots carrot' },
  '172851': { name: 'Ground turkey, 93% lean, cooked', aliases: 'ground turkey turkey' },
  '171971': { name: 'Shrimp, cooked', aliases: 'shrimp prawns' },
  '168250': { name: 'Pork tenderloin, roasted', aliases: 'pork tenderloin pork' },
  '174289': { name: 'Hummus', aliases: 'hummus' },
  '168917': { name: 'Quinoa, cooked', aliases: 'quinoa' },
  '172421': { name: 'Lentils, cooked', aliases: 'lentils' },
  '170845': { name: 'Mozzarella cheese', aliases: 'mozzarella' },
  '174899': { name: 'Bagel, plain', aliases: 'bagel bagels' },
  '173242': { name: 'Flour tortilla', aliases: 'tortilla flour tortilla wrap' },
  '173410': { name: 'Butter', aliases: 'butter' },
  '171413': { name: 'Olive oil', aliases: 'olive oil' },
  '171890': { name: 'Coffee, brewed', aliases: 'coffee black coffee' },
  '169098': { name: 'Orange juice', aliases: 'orange juice oj' },
};

/** USDA food categories by how people usually search for them. */
const PREPARED_CATEGORIES = new Set(['6', '7', '18', '19', '22', '23', '24', '28']);
const RESTAURANT_OR_BRANDED = new Set(['21', '25', '26']);
/** Forms people rarely mean when they type a food's name. */
const UNUSUAL_FORM = /\b(dried|dehydrated|powder(ed)?|dry mix|flour|concentrate|freeze-dried|infant|baby)\b/i;

export function searchRank(categoryId: string, name: string): number {
  const base = RESTAURANT_OR_BRANDED.has(categoryId) ? 2 : PREPARED_CATEGORIES.has(categoryId) ? 1 : 0;
  return base + (UNUSUAL_FORM.test(name) ? 1 : 0);
}

/** Energy (kcal); some foods only carry the Atwater variants. */
export const NUTRIENT_ENERGY = ['1008', '2047', '2048'] as const;
export const NUTRIENT_PROTEIN = '1003';
/** Quality Control Materials and Baby Foods are not useful to search. */
export const EXCLUDED_CATEGORIES = new Set(['27', '3']);
const UNDETERMINED_UNIT = '9999';

/** Splits one CSV line, honoring quotes and doubled quotes. */
export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      out.push(field);
      field = '';
    } else {
      field += ch;
    }
  }
  out.push(field.replace(/\r$/, ''));
  return out;
}

export function rowsToObjects(lines: Iterable<string>): Array<Record<string, string>> {
  const out: Array<Record<string, string>> = [];
  let header: string[] | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = parseCsvLine(line);
    if (!header) {
      header = cells;
      continue;
    }
    const row: Record<string, string> = {};
    header.forEach((key, i) => {
      row[key] = cells[i] ?? '';
    });
    out.push(row);
  }
  return out;
}

function trimNumber(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** "1 cup, chopped", "0.5 cup", "1 serving 1 roll with icing". */
export function portionLabel(row: Record<string, string>, unitNames: ReadonlyMap<string, string>): string | null {
  const amount = Number(row.amount);
  const grams = Number(row.gram_weight);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(grams) || grams <= 0) return null;
  const unit = row.measure_unit_id && row.measure_unit_id !== UNDETERMINED_UNIT ? unitNames.get(row.measure_unit_id) ?? '' : '';
  const words = [unit, row.portion_description, row.modifier].map((w) => (w ?? '').trim()).filter(Boolean).join(' ');
  if (!words) return null;
  return `${trimNumber(amount)} ${words}`.slice(0, 60);
}

export function buildFoods(input: {
  foods: Array<Record<string, string>>;
  /** fdc_id -> nutrient_id -> amount per 100 g */
  nutrients: ReadonlyMap<string, ReadonlyMap<string, number>>;
  portions: Array<Record<string, string>>;
  unitNames: ReadonlyMap<string, string>;
}): FoodRow[] {
  const portionsByFood = new Map<string, Array<{ seq: number; label: string; grams: number }>>();
  for (const p of input.portions) {
    const label = portionLabel(p, input.unitNames);
    if (!label) continue;
    const list = portionsByFood.get(p.fdc_id) ?? [];
    list.push({ seq: Number(p.seq_num) || 0, label, grams: Math.round(Number(p.gram_weight) * 10) / 10 });
    portionsByFood.set(p.fdc_id, list);
  }

  const out: FoodRow[] = [];
  for (const food of input.foods) {
    if (EXCLUDED_CATEGORIES.has(food.food_category_id)) continue;
    const values = input.nutrients.get(food.fdc_id);
    if (!values) continue;
    const kcal = NUTRIENT_ENERGY.map((id) => values.get(id)).find((v) => v !== undefined);
    const protein = values.get(NUTRIENT_PROTEIN);
    if (kcal === undefined || protein === undefined) continue;
    const household = (portionsByFood.get(food.fdc_id) ?? []).sort((a, b) => a.seq - b.seq);
    const seen = new Set<string>();
    const portions = [...household, { seq: Number.MAX_SAFE_INTEGER, label: '100 g', grams: 100 }]
      .filter((p) => (seen.has(p.label) ? false : (seen.add(p.label), true)))
      .map(({ label, grams }) => ({ label, grams }));
    const usdaName = food.description.trim().slice(0, 200);
    const common = COMMON_FOODS[food.fdc_id];
    out.push({
      id: Number(food.fdc_id),
      name: common ? common.name : usdaName,
      kcalPer100g: Math.round(kcal * 10) / 10,
      proteinGPer100g: Math.round(protein * 10) / 10,
      portions,
      searchRank: common ? -1 : searchRank(food.food_category_id, food.description),
      searchText: (common ? `${common.name} ${usdaName} ${common.aliases}` : usdaName).toLowerCase(),
    });
  }
  return out.sort((a, b) => a.id - b.id);
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

/** INSERT statements in batches, idempotent by id. */
export function foodsToSql(rows: readonly FoodRow[], header: string, batchSize = 500): string {
  const parts: string[] = [header.trim(), ''];
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    parts.push(
      'insert into public.foods (id, name, kcal_per_100g, protein_g_per_100g, portions, data_source, search_rank, search_text) values',
    );
    parts.push(
      batch
        .map(
          (r) =>
            `  (${r.id}, ${sqlString(r.name)}, ${r.kcalPer100g}, ${r.proteinGPer100g}, ${sqlString(JSON.stringify(r.portions))}::jsonb, 'usda_sr_legacy', ${r.searchRank}, ${sqlString(r.searchText)})`,
        )
        .join(',\n'),
    );
    parts.push('on conflict (id) do nothing;', '');
  }
  return parts.join('\n');
}
