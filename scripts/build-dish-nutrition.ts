// Works out what one plate of each built-in dish brings (iron, calcium, folate,
// choline, fiber, omega-3 from fish) from USDA FoodData Central SR Legacy CSVs
// (public domain). Download and unzip the dataset, then run:
//
//   npx tsx scripts/build-dish-nutrition.ts <path-to-csv-folder>
//
// It writes supabase/functions/_shared/core/dishNutrition.ts. Run it again after a
// built-in dish is added or changed.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

import { FAMILY_DINNERS } from '../supabase/functions/_shared/core/familyDinners.ts';
import { RECIPES } from '../supabase/functions/_shared/core/recipes.ts';
import { STAGE_DISHES } from '../supabase/functions/_shared/core/stageDishes.ts';
import { bringsFile, fromParts, type Per100 } from './foods/dishes.ts';
import { fdcId, PARTS } from './foods/dishParts.ts';
import { parseCsvLine } from './foods/usda.ts';

const OUTPUT = 'supabase/functions/_shared/core/dishNutrition.ts';

/** FoodData Central's numbers for each nutrient. */
const NUTRIENTS: Record<string, keyof Per100> = {
  '1008': 'kcal',
  '1003': 'proteinG',
  '1079': 'fiberG',
  '1087': 'calciumMg',
  '1089': 'ironMg',
  '1180': 'cholineMg',
  '1190': 'folateMcg',
  '1272': 'dhaG',
  '1278': 'epaG',
};

async function readFoods(dir: string): Promise<Map<string, Per100>> {
  const wanted = new Set(Object.values(PARTS).flatMap((parts) => parts.flatMap(([food]) => fdcId(food) ?? [])));
  const foods = new Map<string, Per100>();
  const stream = readline.createInterface({ input: fs.createReadStream(path.join(dir, 'food_nutrient.csv')) });
  let header: string[] | null = null;
  for await (const line of stream) {
    if (!line.trim()) continue;
    const cells = parseCsvLine(line);
    if (!header) {
      header = cells;
      continue;
    }
    const id = cells[header.indexOf('fdc_id')];
    const field = NUTRIENTS[cells[header.indexOf('nutrient_id')]];
    if (!field || !wanted.has(id)) continue;
    foods.set(id, { ...foods.get(id), [field]: Number(cells[header.indexOf('amount')]) });
  }
  const missing = [...wanted].filter((id) => !foods.has(id));
  if (missing.length > 0) throw new Error(`Not in this dataset: ${missing.join(', ')}`);
  return foods;
}

async function main() {
  const dir = process.argv[2];
  if (!dir) {
    console.error('Usage: npx tsx scripts/build-dish-nutrition.ts <path-to-csv-folder>');
    process.exit(1);
  }
  const foods = await readFoods(dir);
  const dishes = [...RECIPES, ...FAMILY_DINNERS, ...STAGE_DISHES];
  const worked = dishes.map((dish) => ({ dish, brings: fromParts(dish.ingredients, foods) }));
  for (const { dish, brings } of worked) {
    // The calories and protein on the card were written by hand: say so when these differ by a lot.
    const off = Math.abs(brings.kcal - dish.calories) > 60 || Math.abs(brings.proteinG - dish.proteinG) > 6;
    if (off) console.warn(`${dish.key}: card says ${dish.calories} kcal and ${dish.proteinG} g, worked out ${Math.round(brings.kcal)} kcal and ${Math.round(brings.proteinG)} g`);
  }
  fs.writeFileSync(OUTPUT, bringsFile(worked.map(({ dish, brings }) => [dish.key, brings])));
  console.log(`Wrote ${worked.length} dishes to ${OUTPUT}`);
}

void main();
