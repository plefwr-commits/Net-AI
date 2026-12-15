// Builds the Stage 53 world foods migration from scripts/foods/world.ts:
//
//   npx tsx scripts/build-world-foods.ts
//
// It writes supabase/migrations/20270106000200_stage53_world_foods.sql.
// tests/scripts/worldFoods.test.ts fails if the file is out of date.

import fs from 'node:fs';

import { worldFoodsSql } from './foods/world.ts';

export const WORLD_FOODS_MIGRATION = 'supabase/migrations/20270106000200_stage53_world_foods.sql';

fs.writeFileSync(WORLD_FOODS_MIGRATION, worldFoodsSql());
console.log(`Wrote ${WORLD_FOODS_MIGRATION}`);
