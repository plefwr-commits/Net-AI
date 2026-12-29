// Women part 1: what today's answers and the last seven days of meals come to.
// Today's card, Foods for today and the iron, calcium and fiber page all read
// it from here, so they never disagree. Nothing is requested.

import { addDays, dayNumber, toAppDay, weekStart } from '@core/days.ts';
import { type FeelGoodDay, foodsForNeeds, type FoodPick, type HelpTopic, type MonthDay, type Need, needsOf } from '@core/feelGood.ts';
import type { MealKind } from '@core/aiSchemas.ts';
import type { MealRecord } from '@core/meals.ts';
import { slotName } from '@core/mealSlots.ts';
import { type NutrientWeek, nutrientWeek, shortOn } from '@core/nutrients.ts';
import { changeNeeds } from '@core/perimenopause.ts';
import { fiberTargetG, type Garden, gardenFor, mealFiber } from '@core/plants.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import { stageGroup } from '@core/stageMoves.ts';
import type { LocalDate } from '@core/types.ts';

import { gardenMeals } from '@/garden/garden.ts';
import { type HerMealsNow, type HerSetup, mealsNow } from '@/meal/mealsNow.ts';
import type { ChangeNow } from '@/perimenopause/changeNow.ts';

/** Dishes for the meal that's next, and how many snacks go with them. */
export const PICKS = 3;

export interface FoodsNow {
  /** Today's answers, or null before the check. */
  day: FeelGoodDay | null;
  needs: Need[];
  meal: ReturnType<typeof slotName>;
  picks: FoodPick[];
  /** One for later, when the meal itself isn't a snack. */
  snack: FoodPick | null;
  week: NutrientWeek;
  fiberTarget: number;
  /** This week's plants, so the fiber ideas are ones they haven't had. */
  garden: Garden;
  /** Her stage: the day of plates made for it, which the picks start with. Null for everyone else. */
  hers: HerMealsNow | null;
}

export function foodsNow(input: {
  days: readonly FeelGoodDay[];
  topics: readonly HelpTopic[];
  meals: Iterable<MealRecord>;
  timeZone: string;
  today: LocalDate;
  /** App-day minutes. */
  minutes: number;
  prefs: RecipePrefs;
  maintainCalories: number;
  pregnantOrBreastfeeding: boolean;
  /** Better help 1: what following their cycle adds to the day. */
  month?: MonthDay | null;
  /** Better help 2: her days with hot flashes, while she follows them. */
  change?: ChangeNow | null;
  /** Better help 3: what today's signs of a pregnancy or a new baby ask of food. */
  baby?: readonly Need[];
  /** Her stage: what her plates are made from. */
  her?: HerSetup | null;
}): FoodsNow {
  const { today, topics, prefs } = input;
  const day = input.days.find((d) => d.date === today) ?? null;
  const needs = needsOf(day, input.month ?? null, changeNeeds(input.change?.today ?? null), input.baby ?? []);
  const fiberTarget = fiberTargetG(input.maintainCalories, input.pregnantOrBreastfeeding);
  const from = addDays(today, -6);
  const recent = [...input.meals].filter((m) => {
    const { date } = toAppDay(m.loggedAt, input.timeZone);
    return date >= from && date <= today;
  });
  const eaten = gardenMeals(recent, input.timeZone);
  const week = nutrientWeek(
    eaten.map((m) => ({ date: m.date, foodName: m.foodName, fiberG: mealFiber(m) })),
    today,
    fiberTarget,
  );
  const meal = slotName(input.minutes);
  const shared = { needs, topics, short: shortOn(week, fiberTarget), prefs, dayNumber: dayNumber(today), mild: input.change?.mildToday ?? false };
  // Four plates a day, every day: in perimenopause they stay mild until her own days say spicy makes no difference.
  const mild = input.her && stageGroup(input.her.stage) === 'change' ? (input.change?.mildPage ?? true) : shared.mild;
  const hers = input.her ? mealsNow(input.her, { needs, fiberG: fiberTarget, prefs, mild, meals: recent, timeZone: input.timeZone, today, minutes: input.minutes }) : null;
  /** Her plate for a meal comes first. One from the week's plan has its own place. */
  const leading = (of: MealKind, others: FoodPick[], count: number): FoodPick[] => {
    const p = hers?.today.plates.find((x) => x.meal === of && !x.planned);
    if (!p) return others.slice(0, count);
    const first: FoodPick = { recipe: p.recipe, why: p.why?.kind === 'need' ? p.why.need : 'good', tags: p.tags, plate: { why: p.why } };
    return [first, ...others.filter((o) => o.recipe.key !== p.recipe.key)].slice(0, count);
  };
  const picks = leading(meal, foodsForNeeds({ ...shared, meal, count: PICKS }), PICKS);
  // What they're craving is answered even on a day with a lot of low answers: the snack takes it. It is never a dish the meal already has.
  const snacks = meal === 'snack' ? [] : leading('snack', foodsForNeeds({ ...shared, needs: day?.craving ? [day.craving, ...needs.filter((n) => n !== day.craving)] : needs, meal: 'snack', count: PICKS + 1 }), PICKS + 1);
  return {
    day,
    needs,
    meal,
    picks,
    snack: snacks.find((s) => !picks.some((p) => p.recipe.key === s.recipe.key)) ?? null,
    week,
    fiberTarget,
    garden: gardenFor(weekStart(today), today, eaten),
    hers,
  };
}
