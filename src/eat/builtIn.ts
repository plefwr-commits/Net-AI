import { dinnerNamed } from '@core/dinner.ts';
import { HOUSE_DISHES, type Recipe } from '@core/recipes.ts';

/** The built-in recipe a planned dish came from, or null when it's her own. */
export function builtIn(name: string): Recipe | null {
  return dinnerNamed(name) ?? HOUSE_DISHES.find((r) => r.name === name) ?? null;
}
