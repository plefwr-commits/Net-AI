// Adds up what one plate of a dish brings from its ingredients. Pure; used by
// scripts/build-dish-nutrition.ts and tested on its own.

import { fdcId, PARTS, PLAIN } from './dishParts.ts';

/** What 100 g of a food has. Left out: not measured, and counted as none. */
export interface Per100 {
  kcal?: number;
  proteinG?: number;
  fiberG?: number;
  calciumMg?: number;
  ironMg?: number;
  cholineMg?: number;
  folateMcg?: number;
  dhaG?: number;
  epaG?: number;
}

export interface Brings {
  kcal: number;
  proteinG: number;
  fiberG: number;
  calciumMg: number;
  ironMg: number;
  cholineMg: number;
  folateMcg: number;
  omega3Mg: number;
}

export function fromParts(ingredients: readonly string[], foods: ReadonlyMap<string, Per100>): Brings {
  const sum: Brings = { kcal: 0, proteinG: 0, fiberG: 0, calciumMg: 0, ironMg: 0, cholineMg: 0, folateMcg: 0, omega3Mg: 0 };
  for (const line of ingredients) {
    const parts = PARTS[line];
    if (!parts) throw new Error(`No weights for "${line}". Add it to scripts/foods/dishParts.ts.`);
    for (const [food, grams] of parts) {
      const id = fdcId(food);
      const per: Per100 | undefined = id ? foods.get(id) : PLAIN[food as keyof typeof PLAIN];
      if (!per) throw new Error(`No USDA food for "${food}"`);
      const share = grams / 100;
      sum.kcal += (per.kcal ?? 0) * share;
      sum.proteinG += (per.proteinG ?? 0) * share;
      sum.fiberG += (per.fiberG ?? 0) * share;
      sum.calciumMg += (per.calciumMg ?? 0) * share;
      sum.ironMg += (per.ironMg ?? 0) * share;
      sum.cholineMg += (per.cholineMg ?? 0) * share;
      sum.folateMcg += (per.folateMcg ?? 0) * share;
      sum.omega3Mg += ((per.dhaG ?? 0) + (per.epaG ?? 0)) * share * 1000;
    }
  }
  return sum;
}

/** The generated file: iron, calcium, folate, choline, fiber and omega-3 for each dish. */
export function bringsFile(dishes: readonly (readonly [key: string, brings: Brings])[]): string {
  const row = ([key, b]: readonly [string, Brings]) =>
    `  '${key}': { iron: ${b.ironMg.toFixed(1)}, calcium: ${Math.round(b.calciumMg)}, folate: ${Math.round(b.folateMcg)}, choline: ${Math.round(b.cholineMg)}, fiber: ${Math.round(b.fiberG)}, omega3: ${Math.round(b.omega3Mg)} },`;
  return `// Made by scripts/build-dish-nutrition.ts from USDA FoodData Central (SR Legacy).
// Don't edit it by hand: change scripts/foods/dishParts.ts and run the script.
//
// What one plate of each built-in dish brings: iron, calcium and choline in
// milligrams, folate in micrograms (DFE), fiber in grams, and omega-3 from fish
// (DHA and EPA) in milligrams. Estimates, like every number on a dish.

export interface DishBrings {
  iron: number;
  calcium: number;
  folate: number;
  choline: number;
  fiber: number;
  omega3: number;
}

export const DISH_BRINGS: Readonly<Record<string, DishBrings>> = {
${dishes.map(row).join('\n')}
};
`;
}
