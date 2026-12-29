// Her stage: the day of plates everything reads from. Today, Foods for today,
// "What should I eat?" and Meals for you all get it from here, so they never
// disagree. It only puts together what this phone already knows, and sends none
// of it anywhere.

import type { MealKind } from '@core/aiSchemas.ts';
import type { BabyNow, BabyPlan } from '@core/baby.ts';
import { addDays, dayNumber } from '@core/days.ts';
import { type DinnerRecord, dinnersFor, tonightOf } from '@core/dinner.ts';
import { eatMoment, mealsHad } from '@core/eat.ts';
import { ageOn } from '@core/eligibility.ts';
import type { HelpTopic, Need } from '@core/feelGood.ts';
import type { MealRecord } from '@core/meals.ts';
import { HOUSE_DISHES, type Recipe, type RecipePrefs, suitsEater } from '@core/recipes.ts';
import { riskyDish } from '@core/safeFoods.ts';
import { anotherPlate, type HerDay, herDay, type HerMeals, needsFor, type Plate, PLATES, stageAmounts } from '@core/stageMeals.ts';
import { type MoveStage, stageGroup, type StageGroup } from '@core/stageMoves.ts';
import type { LocalDate } from '@core/types.ts';
import { dishOn, type PlannedDish, slotForMeal } from '@core/weekPlan.ts';

import { builtIn } from '@/eat/builtIn.ts';
import { stageNow } from '@/move/movesNow.ts';
import type { MoveData } from '@/move/move.ts';
import type { Profile } from '@/profile/profile.ts';

import { emptyDay, type HerMealsData } from './herMeals.ts';

export type When = 'today' | 'tomorrow';

/** What her plates are made from, besides how today feels. */
export interface HerSetup {
  stage: MoveStage;
  feeding: boolean;
  age: number;
  proteinG: number;
  plan: readonly PlannedDish[];
  dinner: DinnerRecord;
  data: HerMealsData;
}

/** Null for everyone who isn't in one of these stages. */
export function herSetup(input: {
  profile: Pick<Profile, 'sex' | 'pregnantOrBreastfeeding' | 'birthDate'>;
  topics: readonly HelpTopic[];
  babyPlan: BabyPlan | null;
  baby: Exclude<BabyNow, { kind: 'ended' }> | null;
  starts: readonly LocalDate[];
  move: MoveData;
  today: LocalDate;
  proteinG: number;
  plan: readonly PlannedDish[];
  dinner: DinnerRecord;
  data: HerMealsData;
}): HerSetup | null {
  const { profile, baby, today, proteinG, plan, dinner, data } = input;
  if (profile.sex === 'male') return null;
  const stage = stageNow(input);
  return stage ? { stage, feeding: baby?.kind === 'born' && baby.feeding, age: ageOn(profile.birthDate, today), proteinG, plan, dinner, data } : null;
}

/** A plate and how it stands: on the week's plan already, or had. */
export interface MyPlate extends Plate {
  /** Hers from the week's plan, or tonight's dinner once it's decided. */
  planned: PlannedDish | null;
  /** That meal is behind her today. */
  had: boolean;
}

export interface PlatesOn {
  date: LocalDate;
  when: When;
  plates: MyPlate[];
  bars: HerDay['bars'];
  /** The one to make next, or null once the day's done. */
  next: MyPlate | null;
  /** What it was worked out from, for "another one". */
  her: HerMeals;
  day: HerDay;
  /** The answers it goes with (holdPlates). */
  heldFor: string;
  held: boolean;
}

export interface HerMealsNow {
  stage: MoveStage;
  group: StageGroup;
  feeding: boolean;
  today: PlatesOn;
  /** Worked out when it's asked for. */
  tomorrow: () => PlatesOn;
}

/** Working a day out weighs thousands of them, so the last few are kept. */
const KEPT = 8;
const days = new Map<string, HerDay>();

function dayFor(her: HerMeals): HerDay {
  const key = JSON.stringify({ ...her, fixed: Object.entries(her.fixed ?? {}).map(([meal, f]) => [meal, f.recipe.key, f.recipe.name, f.planned]) });
  const known = days.get(key);
  if (known) return known;
  const day = herDay(her);
  days.set(key, day);
  if (days.size > KEPT) days.delete([...days.keys()][0]);
  return day;
}

/** A planned dish as a plate: one of ours, or her own the way she wrote it. */
function asRecipe(dish: PlannedDish, meal: MealKind): Recipe {
  const r = dish.recipe;
  return builtIn(r.name) ?? { key: `planned-${dish.id}`, diet: 'any', contains: [], meal, name: r.name, hook: '', minutes: r.minutes ?? 0, calories: r.calories, proteinG: r.proteinG, ingredients: r.ingredients, steps: r.steps };
}

interface Now {
  needs: readonly Need[];
  fiberG: number;
  prefs: RecipePrefs;
  mild: boolean;
  meals: Iterable<MealRecord>;
  timeZone: string;
  today: LocalDate;
  /** App-day minutes. */
  minutes: number;
}

function platesOn(when: When, setup: HerSetup, now: Now): PlatesOn {
  const { stage, feeding, age, proteinG, plan, dinner, data } = setup;
  const { prefs, mild, today } = now;
  const date = when === 'today' ? today : addDays(today, 1);
  const needs = needsFor(when, now.needs);
  const mine = data.days.find((d) => d.date === date) ?? emptyDay(date);
  const heldFor = [stage, ...needs, mild ? 'mild' : '', '/', ...(prefs.notNow ?? [])].join(' ');
  const held = mine.heldFor === heldFor;
  const table = dinner.table;
  const dinners = table && !(when === 'today' && tonightOf(dinner, today).off) ? dinnersFor(prefs, table).map((r) => r.key) : undefined;
  const settled = new Map<MealKind, PlannedDish>();
  const fixed: NonNullable<HerMeals['fixed']> = {};
  for (const meal of PLATES) {
    const slot = slotForMeal(meal);
    const dish = slot ? dishOn(plan, date, slot) : null;
    if (dish && !(prefs.expecting && riskyDish(dish.recipe))) {
      settled.set(meal, dish);
      fixed[meal] = { recipe: asRecipe(dish, meal), planned: true };
      continue;
    }
    // A pick stays only while it still suits her, and what the table can eat.
    const fits = (key: string | undefined) => {
      const recipe = key ? HOUSE_DISHES.find((r) => r.key === key) : undefined;
      return recipe && suitsEater(recipe, prefs) && !(meal === 'dinner' && dinners && !dinners.includes(recipe.key)) ? recipe : null;
    };
    const recipe = fits(mine.picked[meal]) ?? (held ? fits(mine.held[meal]) : null);
    if (recipe) fixed[meal] = { recipe, planned: false };
  }
  const her: HerMeals = {
    stage,
    feeding,
    amounts: stageAmounts({ stage, feeding, age, fiberG: now.fiberG, proteinG }),
    needs,
    prefs,
    mild,
    dayNumber: dayNumber(date),
    fixed,
    ...(dinners ? { dinners } : {}),
  };
  const day = dayFor(her);
  const had = when === 'today' ? mealsHad(now.meals, today, now.timeZone) : new Set<MealKind>();
  const plates: MyPlate[] = day.plates.map((p) => ({ ...p, planned: settled.get(p.meal) ?? null, had: had.has(p.meal) || settled.get(p.meal)?.cooked === true }));
  return { date, when, plates, bars: day.bars, next: nextPlate(plates, when === 'today' ? { minutes: now.minutes, had } : null), her, day, heldFor, held: held && plates.every((p) => p.planned !== null || mine.held[p.meal] === p.recipe.key || mine.picked[p.meal] === p.recipe.key) };
}

/** The first one still to come. A meal whose time has gone by isn't brought up again. */
function nextPlate(plates: readonly MyPlate[], now: { minutes: number; had: ReadonlySet<MealKind> } | null): MyPlate | null {
  if (!now) return plates[0] ?? null;
  const { meal, bite } = eatMoment({ ...now, tonight: false });
  const from = bite === 'morning' ? 'lunch' : bite === 'evening' || bite === 'late' ? null : meal;
  if (from === null) return plates.find((p) => p.meal === 'snack' && !p.had) ?? null;
  const at = PLATES.findIndex((m) => m === from);
  return plates.find((p) => PLATES.findIndex((m) => m === p.meal) >= at && !p.had) ?? null;
}

export function mealsNow(setup: HerSetup, now: Now): HerMealsNow {
  return { stage: setup.stage, group: stageGroup(setup.stage), feeding: setup.feeding, today: platesOn('today', setup, now), tomorrow: () => platesOn('tomorrow', setup, now) };
}

/** Another dish for one meal of a day, or null when there's no other that suits her. */
export function anotherFor(on: PlatesOn, meal: MealKind, data: HerMealsData): Recipe | null {
  return anotherPlate(on.her, on.day, meal, data.days.find((d) => d.date === on.date)?.seen[meal] ?? []);
}
