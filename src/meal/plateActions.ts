// What can be done with her plates, the same way from Meals for you and from her
// gentle week: cook one, shop for it, and keep a day the way she has seen it.

import { useEffect } from 'react';

import { type DinnerRecord, dinnerNamed, platesFor, thingsFor } from '@core/dinner.ts';
import type { LocalDate } from '@core/types.ts';

import { cookRecipe } from '@/cook/cookRecipe.ts';
import { cookPlanned } from '@/cook/weekPlan.ts';
import { cookTonight, toBuy } from '@/dinner/dinner.ts';

import { holdPlates, pickPlates } from './herMeals.ts';
import type { MyPlate, PlatesOn } from './mealsNow.ts';

/** A dish from the week's plan is ticked off there when it's cooked, and dinner is cooked for the table. */
export function cookPlate(today: LocalDate, { planned, meal, recipe }: MyPlate): void {
  if (!planned) cookRecipe(recipe);
  else if (meal === 'dinner') cookTonight(today, planned);
  else cookPlanned(today, planned);
}

/** What to buy for a plate. Dinner is for everyone at the table, once she has said who that is. */
export function foodFor({ planned, meal, recipe }: MyPlate, record: DinnerRecord): readonly string[] {
  if (planned) return toBuy(planned, record) ?? planned.recipe.ingredients;
  const forTable = meal === 'dinner' && record.table ? dinnerNamed(recipe.name) : null;
  return forTable && record.table ? thingsFor(forTable, platesFor(record.table)).map((thing) => thing.line) : recipe.ingredients;
}

const keysOf = (plates: readonly MyPlate[]) => Object.fromEntries(plates.filter((p) => !p.planned).map((p) => [p.meal, p.recipe.key]));

/** Their food is on the list, so these stay the plates for that day. */
export const keepPlates = (date: LocalDate, plates: readonly MyPlate[]): Promise<void> => pickPlates(date, keysOf(plates), plates.map((p) => p.recipe.key));

/** The day stays the way she sees it, until how she feels or what she leaves out changes. */
export function useHeldPlates({ date, held, heldFor, plates }: PlatesOn, keep = true): void {
  const keys = JSON.stringify(keysOf(plates));
  useEffect(() => {
    if (keep && !held) void holdPlates(date, JSON.parse(keys) as Record<string, string>, heldFor);
  }, [keep, held, date, keys, heldFor]);
}
