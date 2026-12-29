// What tonight's decision is made from: her day, her week, the table, and what's
// already planned. Null until everything on this phone has been read.

import { type DinnerAsk, dinnerApplies, type DinnerRecord, NEW_TABLE } from '@core/dinner.ts';
import type { Need } from '@core/feelGood.ts';
import { shortOn } from '@core/nutrients.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { feelGoodOn, feelGoodStore, useFeelGood } from '@/feelGood/feelGood.ts';
import type { FoodsNow } from '@/feelGood/today.ts';
import type { Profile } from '@/profile/profile.ts';

const NO_NEEDS: readonly Need[] = [];

export function dinnerAsk(input: {
  record: DinnerRecord;
  prefs: RecipePrefs;
  /** Null with the check-in off: her day isn't known, so the table and the week decide. */
  now: Pick<FoodsNow, 'needs' | 'week' | 'fiberTarget' | 'hers'> | null;
  mild: boolean;
  plan: readonly PlannedDish[];
  today: LocalDate;
}): Omit<DinnerAsk, 'speed'> {
  const { record, prefs, now, mild, plan, today } = input;
  return {
    table: record.table ?? NEW_TABLE,
    prefs,
    needs: now?.needs ?? NO_NEEDS,
    mild,
    short: now ? shortOn(now.week, now.fiberTarget) : [],
    nights: record.nights,
    lead: now?.hers?.today.plates.find((p) => p.meal === 'dinner' && !p.planned)?.recipe.key ?? null,
    planned: plan.filter((d) => d.slot === 'dinner' && d.date > today).map((d) => d.recipe.name),
    today,
  };
}

/** For women, anyone who'd rather not say, and anyone who turned on the check-in. */
export function useDinnerShows(profile: Profile | null): boolean {
  const { on } = useFeelGood();
  return profile !== null && dinnerApplies(profile.sex, feelGoodOn(on, profile.sex));
}

/** The same outside a screen, once the check-in's choice is read (loadFeelGood). */
export function showsDinner(profile: Profile): boolean {
  return dinnerApplies(profile.sex, feelGoodOn(feelGoodStore.get().on, profile.sex));
}
