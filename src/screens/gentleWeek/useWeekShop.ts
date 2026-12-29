// The food for her week, as one tidy list. Fresh chicken and fish keep for a day
// or two in the fridge, so it starts with the next three days that still have
// something to make. The rest of the week is one more tap, with a word on freezing.

import { useState } from 'react';

import { addOneList, useShoppingList } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { useDinner } from '@/dinner/dinner.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { emptyDay, type HerMealsData } from '@/meal/herMeals.ts';
import type { MyPlate, PlatesOn } from '@/meal/mealsNow.ts';
import { foodFor, keepPlates } from '@/meal/plateActions.ts';

const SHOP_DAYS = 3;

export interface WeekShop {
  /** The next three days' plates that aren't on the list yet, a day at a time. */
  first: PlatesOn[];
  later: PlatesOn[];
  shop: (days: readonly PlatesOn[]) => Promise<void>;
  /** How many things the last tap put on the list. */
  added: number | null;
  /** That tap was for the rest of the week. */
  ahead: boolean;
}

export function useWeekShop(days: readonly PlatesOn[], data: HerMealsData): WeekShop {
  const { record } = useDinner();
  const items = useShoppingList();
  const [added, setAdded] = useState<number | null>(null);
  const [ahead, setAhead] = useState(false);

  /** What's still to make on a day, and what of that still needs its food. */
  const toMake = (on: PlatesOn) => on.plates.filter((p) => !p.had);
  const toBuy = (on: PlatesOn): PlatesOn => {
    const { shopped, picked } = data.days.find((d) => d.date === on.date) ?? emptyDay(on.date);
    // A dish from the week's plan, or one she picked, may be on the list from its own page.
    const listed = (p: MyPlate) => (p.planned !== null || picked[p.meal] === p.recipe.key) && items.some((i) => i.dish === p.recipe.name);
    return { ...on, plates: toMake(on).filter((p) => !shopped.includes(p.recipe.key) && !listed(p)) };
  };
  const cooking = days.filter((on) => toMake(on).length > 0);
  const still = (some: readonly PlatesOn[]) => some.map(toBuy).filter((on) => on.plates.length > 0);

  const first = still(cooking.slice(0, SHOP_DAYS));
  const later = still(cooking.slice(SHOP_DAYS));

  async function shop(some: readonly PlatesOn[]) {
    playHaptic('stepDone');
    setAhead(some === later);
    const n = await addOneList(
      some.flatMap((on) => on.plates.flatMap((p) => foodFor(p, record))),
      copy.gentleWeek.listName,
    );
    for (const on of some) await keepPlates(on.date, on.plates);
    setAdded(n);
  }

  return { first, later, shop, added, ahead };
}
