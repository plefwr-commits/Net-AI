// The dishes "What should I eat?" goes through for right now, best first. They
// start with the ones Today and Foods for today show, so the pages agree, and
// go on from there for "Something else". Made on the phone; nothing is sent.

import type { MealKind } from '@core/aiSchemas.ts';
import { dayNumber } from '@core/days.ts';
import { dinnerNamed, fitsSpeed, type Speed, SPEEDS } from '@core/dinner.ts';
import { foodsForNeeds, type FoodPick } from '@core/feelGood.ts';
import { shortOn } from '@core/nutrients.ts';
import { type Recipe, RECIPES } from '@core/recipes.ts';

import type { FoodsToday } from '@/feelGood/useFoodsNow.ts';

/** How far "Something else" goes before it comes around again. */
export const DISHES = 12;

export function dishesNow(foods: Pick<FoodsToday, 'now' | 'data' | 'prefs' | 'change' | 'today'>, meal: MealKind): FoodPick[] {
  const { now, data, prefs, change, today } = foods;
  const first = meal === now.meal ? now.picks : meal === 'snack' && now.snack ? [now.snack] : [];
  const rest = foodsForNeeds({
    needs: now.needs,
    topics: data.topics,
    short: shortOn(now.week, now.fiberTarget),
    prefs,
    dayNumber: dayNumber(today),
    mild: change?.mildToday ?? false,
    meal,
    count: DISHES,
  });
  return [...first, ...rest.filter((p) => !first.some((f) => f.recipe.key === p.recipe.key))];
}

/** The built-in recipe a planned dish came from, or null when it's her own. */
export function builtIn(name: string): Recipe | null {
  return dinnerNamed(name) ?? RECIPES.find((r) => r.name === name) ?? null;
}

/** The tempos that narrow these dishes down: one that fits them all, or none, isn't a choice. */
export function speedsAmong(dishes: readonly FoodPick[]): Speed[] {
  const some = SPEEDS.filter((s) => {
    const n = s === 'any' ? 0 : dishes.filter((d) => fitsSpeed(d.recipe, s)).length;
    return n > 0 && n < dishes.length;
  });
  return some.length > 0 ? ['any', ...some] : [];
}
