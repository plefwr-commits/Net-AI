// Her stage: a day of four plates built around where a woman is (a pregnancy, the
// first year with a baby, perimenopause and after), how today feels, and what
// she can't face right now. The phone puts it together from the built-in dishes,
// so it works without a connection and nothing about her has to be sent anywhere.
//
// Each stage leans on three nutrients it asks more of. How much a dish brings is
// worked out from the USDA's figures (dishNutrition.ts), and how much a day asks
// for is what the National Institutes of Health give for her age and stage. The
// plates are a start, never a limit, and they don't replace a prenatal vitamin or
// what her own doctor says.

import type { MealKind } from './aiSchemas.ts';
import { mentionsFood } from './coachMemory.ts';
import { DISH_BRINGS } from './dishNutrition.ts';
import { type DishTag, dishTags, type Need, needScore, sitsWell } from './feelGood.ts';
import { calciumAmount } from './nutrients.ts';
import type { Practice } from './personal.ts';
import { isSpicyDish } from './perimenopause.ts';
import { HOUSE_DISHES, LEAVE_OUTS, type LeaveOut, LONG_COOK_MIN, loveScore, needsNoHeat, type Recipe, recipeEnglish, type RecipePrefs, suitsEater } from './recipes.ts';
import { type MoveStage, stageGroup, type StageGroup } from './stageMoves.ts';
import type { ProteinKey } from './taste.ts';

/** In the order of the day. */
export const PLATES = ['breakfast', 'lunch', 'snack', 'dinner'] as const satisfies readonly MealKind[];

// ---------- what a stage asks more of

export const STAGE_NUTRIENTS = ['iron', 'calcium', 'folate', 'choline', 'fiber', 'protein'] as const;
export type StageNutrient = (typeof STAGE_NUTRIENTS)[number];

/** The three a stage leans on, the one that matters most first. */
export function stageNutrients(stage: MoveStage, feeding: boolean): readonly StageNutrient[] {
  switch (stage) {
    case 'first':
      return ['folate', 'choline', 'iron'];
    case 'second':
      return ['iron', 'calcium', 'choline'];
    case 'third':
      return ['iron', 'choline', 'fiber'];
    case 'unsure':
      return ['folate', 'iron', 'choline'];
    case 'early':
      return feeding ? ['iron', 'choline', 'fiber'] : ['iron', 'protein', 'fiber'];
    case 'mending':
    case 'stronger':
      return feeding ? ['choline', 'calcium', 'protein'] : ['iron', 'protein', 'fiber'];
    case 'changing':
      return ['protein', 'calcium', 'fiber'];
    case 'after':
      return ['calcium', 'protein', 'fiber'];
  }
}

/**
 * How much a day asks for at her stage: milligrams, micrograms of folate, grams of
 * fiber and protein. Iron, calcium, folate and choline are the NIH's amounts;
 * fiber and protein are the ones the rest of the app already goes by.
 */
export function stageAmounts(who: { stage: MoveStage; feeding: boolean; age: number; fiberG: number; proteinG: number }): Record<StageNutrient, number> {
  const { stage, feeding, age } = who;
  const group = stageGroup(stage);
  const usualIron = age < 19 ? 15 : age <= 50 ? 18 : 8;
  return {
    iron: group === 'expecting' ? 27 : feeding ? (age < 19 ? 10 : 9) : usualIron,
    calcium: calciumAmount({ sex: 'female', age }).max,
    folate: group === 'expecting' ? 600 : feeding ? 500 : 400,
    // Not knowing whether she's pregnant or breastfeeding, the higher of the two.
    choline: stage === 'unsure' || feeding ? 550 : group === 'expecting' ? 450 : age < 19 ? 400 : 425,
    fiber: who.fiberG,
    protein: who.proteinG,
  };
}

export function bringsOf(recipe: Recipe, nutrient: StageNutrient): number {
  return nutrient === 'protein' ? recipe.proteinG : (DISH_BRINGS[recipe.key]?.[nutrient] ?? 0);
}

/** How much of a day the plates bring, in words: she never has to read a milligram. */
export type AmountWord = 'all' | 'most' | 'half' | 'some';

export function amountWord(share: number): AmountWord {
  return share >= 0.95 ? 'all' : share >= 0.6 ? 'most' : share >= 0.4 ? 'half' : 'some';
}

// ---------- what she can't face right now

const LEAVE_OUTS_FOR: Record<StageGroup, readonly LeaveOut[]> = {
  expecting: ['smells', 'hotFood', 'meat', 'chicken', 'eggs', 'fish', 'dairy', 'longCook'],
  born: ['longCook', 'spicy', 'smells', 'meat', 'fish', 'eggs', 'dairy'],
  change: ['spicy', 'hotFood', 'longCook', 'meat', 'fish', 'dairy'],
};

/** Only the ones that fit where she is, and nothing her way of eating leaves out already. One that is on can always be taken off again. */
export function leaveOutsFor(stage: MoveStage, prefs: Pick<RecipePrefs, 'diet' | 'avoid' | 'notNow'>): LeaveOut[] {
  const vegetarian = prefs.diet === 'vegetarian' || prefs.diet === 'vegan';
  const gone: Partial<Record<LeaveOut, boolean>> = {
    meat: vegetarian || prefs.diet === 'pescatarian',
    chicken: vegetarian || prefs.diet === 'pescatarian',
    fish: vegetarian || prefs.avoid.includes('fish'),
    eggs: prefs.diet === 'vegan' || prefs.avoid.includes('eggs'),
    dairy: prefs.diet === 'vegan' || prefs.avoid.includes('dairy'),
  };
  const fits = LEAVE_OUTS_FOR[stageGroup(stage)].filter((l) => !gone[l]);
  return LEAVE_OUTS.filter((l) => fits.includes(l) || prefs.notNow?.includes(l));
}

// ---------- the day

/** What her moves make of a day: a strong one, or one of rest. Softer days ask nothing special of the plates. */
export type DayKind = 'strong' | 'rest';

/** Why a plate is there: something today asks for, a nutrient her stage leans on, a fish day, what her moves make of the day, or her own week's plan. */
export type PlateWhy = { kind: 'need'; need: Need } | { kind: 'brings'; nutrient: StageNutrient } | { kind: 'fish' } | { kind: DayKind } | { kind: 'planned' };

export interface Plate {
  meal: MealKind;
  recipe: Recipe;
  /** Null when the dish speaks for itself. */
  why: PlateWhy | null;
  tags: DishTag[];
}

export interface HerDay {
  /** In the order of the day. A meal with nothing that suits her has no plate. */
  plates: Plate[];
  /** What the plates come to, for the three her stage leans on. */
  bars: { nutrient: StageNutrient; amount: number; of: number; share: number }[];
}

export interface HerMeals {
  stage: MoveStage;
  /** She breastfeeds. */
  feeding: boolean;
  amounts: Record<StageNutrient, number>;
  /** What today asks for (needsOf), or just "good" for another day. */
  needs: readonly Need[];
  /** How she eats, with what she can't face right now (notNow). */
  prefs: RecipePrefs;
  /** Nothing spicy: in perimenopause, until her own days say it makes no difference. */
  mild: boolean;
  dayNumber: number;
  /** What her moves make of it. */
  kind?: DayKind | null;
  /** The lunches and dinners of the days before, with how many days ago each one was. */
  lately?: Readonly<Record<string, number>>;
  /** Dishes that are settled: what she swapped in, and what's in the week's plan. */
  fixed?: Partial<Record<MealKind, { recipe: Recipe; planned: boolean }>>;
  /** The dinners everyone at her table can eat, once she has said who is there. */
  dinners?: readonly string[];
}

/** This many of each meal are weighed against each other. */
const REACH = 8;
/** What a full day of one nutrient is worth next to how well a dish suits today. */
const NUTRIENT_WORTH = [7, 5, 4] as const;
/** From this much omega-3 (DHA and EPA), a fish dish makes it a fish day. */
export const FISH_DAY_MG = 200;
/** Two fish days a week, three days apart and then four (the FDA and EPA say 8 to 12 ounces a week while pregnant or breastfeeding). */
const FISH_DAYS: readonly number[] = [1, 4];

/** What a dish is built on, so a day isn't chicken twice. */
const BUILT_ON = ['chicken', 'turkey', 'beef', 'salmon', 'tuna', 'sardines', 'cod', 'shrimp', 'tofu', 'lentils', 'beans', 'chickpeas', 'edamame', 'eggs?', 'oats', 'yogurt', 'cottage cheese', 'kefir', 'cheddar', 'sweet potato', 'potato', 'pasta', 'rice', 'quinoa', 'tortillas?', 'smoothie', 'toast', 'crackers', 'strawberr(?:y|ies)'];
const BUILT_WORDS = new RegExp(`\\b(?:${BUILT_ON.map((w) => `(${w})`).join('|')})\\b`, 'g');

/** One bit for each thing on the list, so two dishes are compared at once. */
function builtOn(r: Recipe): number {
  let bits = 0;
  for (const m of recipeEnglish(r).toLowerCase().matchAll(BUILT_WORDS)) bits |= 1 << m.slice(1).findIndex((w) => w !== undefined);
  return bits;
}

/** A dish that had its turn waits a day or two, as long as there are enough others. */
const turnsFor = (dishes: number) => (dishes >= 9 ? 3 : dishes >= 4 ? 2 : 1);
const TURN_WORTH = 5;
/** The same supper twice in a few days is dull, so it comes after everything else that suits her. */
export const LATELY_DAYS = 5;
const lateLoss = (daysAgo: number | undefined) => (daysAgo === undefined || daysAgo > LATELY_DAYS ? 0 : daysAgo <= 3 ? -14 : -7);
/** What today asks for comes before variety. */
const NEED_WORTH = [1.5, 0.75] as const;

/** The same dish and day always give the same number between 0 and 1. */
function turnOf(key: string, day: number): number {
  let h = 23 + (day % 9973) * 7919;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 104729;
  return h / 104729;
}

const LEND: Record<MealKind, readonly MealKind[]> = {
  breakfast: ['snack', 'lunch'],
  lunch: ['dinner', 'breakfast', 'snack'],
  dinner: ['lunch', 'breakfast', 'snack'],
  snack: ['breakfast'],
};

interface Able {
  recipe: Recipe;
  /** How well it suits today and her, before what it brings. */
  fit: number;
  brings: number[];
  fiberG: number;
  built: number;
  fish: boolean;
}

function suitsNow(r: Recipe, her: HerMeals): boolean {
  return suitsEater(r, her.prefs) && sitsWell(r, her.needs, her.mild);
}

/** After strength work, protein helps the muscles build (15 to 25 g within a couple of hours, says the American College of Sports Medicine). */
const STRONG_PROTEIN_G = 40;
const STRONG_WORTH = 4;
/** Enough to say so. */
const STRONG_PLATE_G = 25;
/** Dinner on the table this fast is quick. */
const REST_MINUTES = 20;
/** A day of rest is one from the kitchen too. */
const restful = (minutes: number) => (minutes <= 10 ? 4 : minutes <= 15 ? 2.5 : minutes <= 20 ? 1.5 : 0);
const forKind = (r: Recipe, kind: DayKind | null | undefined): number => (kind === 'strong' ? Math.min(1, r.proteinG / STRONG_PROTEIN_G) * STRONG_WORTH : kind === 'rest' ? restful(r.minutes) : 0);

const hasFish = (r: Recipe) => r.contains.some((c) => c === 'fish' || c === 'shellfish');
const isFish = (r: Recipe) => hasFish(r) && (DISH_BRINGS[r.key]?.omega3 ?? 0) >= FISH_DAY_MG;
/** Off a fish day, any fish waits, so a week stays at two or three helpings. */
const FISH_WAITS = -7;

/** With fewer dishes than this, a meal borrows from the others. */
const ENOUGH_DISHES = 5;
const OWN_MEAL_WORTH = 4;

const bringing = (recipe: Recipe, her: HerMeals, kinds: readonly StageNutrient[]) => ({
  brings: kinds.map((k) => bringsOf(recipe, k) / her.amounts[k]),
  fiberG: bringsOf(recipe, 'fiber'),
  built: builtOn(recipe),
  fish: hasFish(recipe),
});

/** Everything that suits her for a meal, best first. When its own dishes run low, another meal lends some. */
function ableFor(meal: MealKind, her: HerMeals, kinds: readonly StageNutrient[]): Able[] {
  const pool: Recipe[] = [];
  for (const from of [meal, ...LEND[meal]]) {
    pool.push(...HOUSE_DISHES.filter((r) => r.meal === from && suitsNow(r, her) && !(meal === 'dinner' && her.dinners && !her.dinners.includes(r.key))));
    if (pool.length >= ENOUGH_DISHES) break;
  }
  const group = stageGroup(her.stage);
  const fishDay = FISH_DAYS.includes(her.dayNumber % 7);
  const turns = turnsFor(pool.length);
  return pool
    .map((recipe, i) => {
      const byNeed = her.needs.reduce((n, need, at) => n + needScore(recipe, need) * NEED_WORTH[Math.min(at, 1)], 0);
      const turn = ((i + her.dayNumber) % turns === 0 ? TURN_WORTH : 0) + turnOf(recipe.key, her.dayNumber) * 2;
      const quick = her.stage === 'early' ? (recipe.minutes <= 10 ? 1 : recipe.minutes <= 20 ? 0.4 : 0) : 0;
      const oneHand = group === 'born' ? needScore(recipe, 'oneHand') * 0.2 : 0;
      const fish = !hasFish(recipe) ? 0 : !fishDay ? FISH_WAITS : isFish(recipe) ? 1.6 : 0;
      return {
        recipe,
        fit: byNeed + quick + oneHand + fish + forKind(recipe, her.kind) + loveScore(recipe, her.prefs) * 0.8 + turn + lateLoss(her.lately?.[recipe.key]) + (recipe.meal === meal ? OWN_MEAL_WORTH : 0),
        ...bringing(recipe, her, kinds),
      };
    })
    .sort((a, b) => worth(b) - worth(a));
}

const worth = (a: Able) => a.fit + a.brings.reduce((n, share, i) => n + Math.min(1, share) * NUTRIENT_WORTH[i], 0);

/** Four plates are a real day of food. It is never shown, and there is no such thing as too much. */
const ENOUGH_KCAL = 1800;
const ENOUGH_WORTH = 8;
/** Beans at every meal is more than a tummy likes in one day. */
const PLENTY_OF_FIBER_G = 42;

function dayWorth(day: readonly Able[]): number {
  let kcal = 0;
  let fiber = 0;
  let one = 0;
  let two = 0;
  let three = 0;
  let fit = 0;
  let seen = 0;
  let again = 0;
  let fish = 0;
  // Thousands of days are weighed for one, and a week has seven, so this only adds up.
  for (const a of day) {
    kcal += a.recipe.calories;
    fiber += a.fiberG;
    one += a.brings[0]!;
    two += a.brings[1]!;
    three += a.brings[2]!;
    fit += a.fit;
    // The same thing twice in a day is dull.
    for (let both = seen & a.built; both !== 0; both &= both - 1) again++;
    seen |= a.built;
    if (a.fish) fish++;
  }
  return (
    Math.min(1, kcal / ENOUGH_KCAL) * ENOUGH_WORTH +
    Math.min(1, one) * NUTRIENT_WORTH[0] +
    Math.min(1, two) * NUTRIENT_WORTH[1] +
    Math.min(1, three) * NUTRIENT_WORTH[2] -
    Math.max(0, fiber - PLENTY_OF_FIBER_G) * 0.4 +
    fit -
    again * 1.4 -
    Math.max(0, fish - 1) * 4
  );
}

const unlike = (day: readonly Able[], next: Able) => !day.some((a) => a.recipe.key === next.recipe.key);

/**
 * The four plates: out of everything that suits her, the four that together
 * bring the most of what her stage asks for, answer today, and don't repeat
 * themselves. Tomorrow's turn is another day's, so dishes come back rarely.
 */
export function herDay(her: HerMeals): HerDay {
  const kinds = stageNutrients(her.stage, her.feeding);
  const settled = PLATES.flatMap((meal) => her.fixed?.[meal]?.recipe.key ?? []);
  const able = PLATES.map((meal) => {
    const fixed = her.fixed?.[meal];
    if (fixed) return [{ recipe: fixed.recipe, fit: 0, ...bringing(fixed.recipe, her, kinds) }];
    return ableFor(meal, her, kinds)
      .filter((a) => !settled.includes(a.recipe.key))
      .slice(0, REACH);
  });
  let best: Able[] = [];
  let bestWorth = -Infinity;
  const walk = (at: number, day: Able[]) => {
    if (at === able.length) {
      const n = dayWorth(day);
      if (n > bestWorth) [best, bestWorth] = [[...day], n];
      return;
    }
    // Her own week may well have the same dish twice (last night's dinner makes a fine lunch).
    const next = her.fixed?.[PLATES[at]] ? able[at] : able[at].filter((a) => unlike(day, a));
    if (next.length === 0) return walk(at + 1, day);
    for (const a of next) {
      day.push(a);
      walk(at + 1, day);
      day.pop();
    }
  };
  walk(0, []);
  const plates = PLATES.flatMap((meal, i) => {
    const a = best.find((b) => able[i].includes(b));
    return a ? [{ meal, recipe: a.recipe }] : [];
  });
  const whys = whysFor(plates, her, kinds);
  return {
    plates: plates.map((p, i) => ({ ...p, why: whys[i], tags: dishTags(p.recipe) })),
    bars: kinds.map((nutrient) => {
      const amount = plates.reduce((n, p) => n + bringsOf(p.recipe, nutrient), 0);
      const of = her.amounts[nutrient];
      return { nutrient, amount, of, share: Math.min(1, amount / of) };
    }),
  };
}

/** From this score a dish answers a need well enough to say so. */
const ANSWERS = 2;
/** And from this share of a day it brings enough of something. */
const BRINGS_ENOUGH = 0.2;

/** The plate that answers her moves: the one with the most protein on a strong day, and dinner on a day of rest, when it's quick. */
function plateForKind(plates: readonly { meal: MealKind; recipe: Recipe }[], kind: DayKind | null | undefined): MealKind | null {
  if (kind === 'rest') return plates.find((p) => p.meal === 'dinner' && p.recipe.minutes > 0 && p.recipe.minutes <= REST_MINUTES)?.meal ?? null;
  if (kind !== 'strong') return null;
  const most = plates.reduce<{ meal: MealKind; recipe: Recipe } | null>((best, p) => (best && best.recipe.proteinG >= p.recipe.proteinG ? best : p), null);
  return most && most.recipe.proteinG >= STRONG_PLATE_G ? most.meal : null;
}

/** A reason for each plate, the strongest first, and no reason twice. */
function whysFor(plates: readonly { meal: MealKind; recipe: Recipe }[], her: HerMeals, kinds: readonly StageNutrient[]): (PlateWhy | null)[] {
  const kindPlate = plateForKind(plates, her.kind);
  const options = plates.map(({ meal, recipe }) => {
    if (her.fixed?.[meal]?.planned) return [{ why: { kind: 'planned' } as PlateWhy, id: 'planned', n: 99 }];
    return [
      ...her.needs.filter((need) => need !== 'good' && needScore(recipe, need) >= ANSWERS).map((need, i) => ({ why: { kind: 'need', need } as PlateWhy, id: `need-${need}`, n: 3 - i * 0.3 })),
      ...(kindPlate === meal && her.kind ? [{ why: { kind: her.kind } as PlateWhy, id: her.kind, n: 2.6 }] : []),
      ...(isFish(recipe) ? [{ why: { kind: 'fish' } as PlateWhy, id: 'fish', n: 2.5 }] : []),
      ...kinds
        .map((nutrient) => ({ why: { kind: 'brings', nutrient } as PlateWhy, id: nutrient as string, n: (bringsOf(recipe, nutrient) / her.amounts[nutrient]) * 4 }))
        .filter((o) => o.n >= BRINGS_ENOUGH * 4),
    ];
  });
  const whys: (PlateWhy | null)[] = plates.map(() => null);
  const said = new Set<string>();
  for (let round = 0; round < plates.length; round++) {
    const open = options.flatMap((list, i) => (whys[i] ? [] : list.filter((o) => o.id === 'planned' || !said.has(o.id)).map((o) => ({ ...o, i }))));
    const top = open.sort((a, b) => b.n - a.n)[0];
    if (!top) break;
    whys[top.i] = top.why;
    said.add(top.id);
    // After her moves is about the protein already.
    if (top.id === 'strong') said.add('protein');
  }
  return whys;
}

/** Another dish for one meal, with the rest of the day as it is: the best one she hasn't seen, then around again. Null when there's no other. */
export function anotherPlate(her: HerMeals, day: HerDay, meal: MealKind, seen: readonly string[]): Recipe | null {
  const kinds = stageNutrients(her.stage, her.feeding);
  const now = day.plates.find((p) => p.meal === meal)?.recipe.key;
  const rest: Able[] = day.plates.filter((p) => p.meal !== meal).map(({ recipe }) => ({ recipe, fit: 0, ...bringing(recipe, her, kinds) }));
  const others = ableFor(meal, her, kinds)
    .filter((a) => a.recipe.key !== now && unlike(rest, a))
    .sort((a, b) => dayWorth([...rest, b]) - dayWorth([...rest, a]));
  return (others.find((a) => !seen.includes(a.recipe.key)) ?? others[0])?.recipe ?? null;
}

// ---------- the AI's turn

/** What suits a stage to build a new dish on, for when she has no wish of her own. */
const GOOD_BASES: Record<StageNutrient, readonly ProteinKey[]> = {
  iron: ['beef', 'beans', 'turkey'],
  calcium: ['greek_yogurt', 'tofu', 'cottage_cheese'],
  folate: ['beans', 'eggs'],
  choline: ['eggs', 'salmon', 'chicken'],
  fiber: ['beans'],
  protein: ['chicken', 'fish', 'greek_yogurt', 'tofu'],
};

const BASE_WORDS: Partial<Record<ProteinKey, LeaveOut>> = { beef: 'meat', turkey: 'meat', pork: 'meat', chicken: 'chicken', eggs: 'eggs', salmon: 'fish', tuna: 'fish', shrimp: 'fish', fish: 'fish', greek_yogurt: 'dairy', cottage_cheese: 'dairy' };
const ANIMAL: readonly ProteinKey[] = ['chicken', 'beef', 'turkey', 'pork'];
const SEAFOOD: readonly ProteinKey[] = ['salmon', 'tuna', 'shrimp', 'fish'];
const NO_PORK: readonly Practice[] = ['kosher', 'halal'];

/** What she can ask a new dish to be built on: nothing she doesn't eat or can't face. */
export function basesFor(prefs: RecipePrefs): ProteinKey[] {
  const { diet, avoid, notNow = [] } = prefs;
  const plants = diet === 'vegetarian' || diet === 'vegan';
  const all: readonly ProteinKey[] = ['eggs', 'chicken', 'beef', 'turkey', 'pork', 'salmon', 'fish', 'shrimp', 'beans', 'tofu', 'greek_yogurt', 'cottage_cheese'];
  return all.filter((p) => {
    if (ANIMAL.includes(p) && (plants || diet === 'pescatarian')) return false;
    if (SEAFOOD.includes(p) && (plants || avoid.includes(p === 'shrimp' ? 'shellfish' : 'fish'))) return false;
    if (p === 'pork' && NO_PORK.some((x) => prefs.practices?.includes(x))) return false;
    if (p === 'shrimp' && prefs.practices?.includes('kosher')) return false;
    if (p === 'eggs' && (diet === 'vegan' || avoid.includes('eggs'))) return false;
    if ((p === 'greek_yogurt' || p === 'cottage_cheese') && (diet === 'vegan' || avoid.includes('dairy'))) return false;
    if (p === 'tofu' && avoid.includes('soy')) return false;
    const out = BASE_WORDS[p];
    return !(out && notNow.includes(out));
  });
}

/** What the phone asks for when she has picked nothing: two things that suit her stage. */
export function goodBases(stage: MoveStage, feeding: boolean, can: readonly ProteinKey[], day: number): ProteinKey[] {
  const wanted = [...new Set(stageNutrients(stage, feeding).flatMap((n) => GOOD_BASES[n]))].filter((p) => can.includes(p));
  if (wanted.length <= 2) return wanted;
  return [wanted[day % wanted.length], wanted[(day + 1) % wanted.length]];
}

/** Foods that bring a lot of something, by the words in a dish the AI made. Its amounts aren't known, so there is no number. */
const BRINGS_WORDS: readonly [StageNutrient | 'fish', RegExp][] = [
  ['folate', /\b(spinach|kale|asparagus|broccoli|lentils?|chickpeas?|black beans?|white beans?|edamame|avocado|espinacas?|esp[aá]rragos?|br[oó]coli|lentejas?|garbanzos?|frijoles?|edamames?|aguacate)\b/i],
  ['choline', /\b(eggs?|salmon|beef|chicken|turkey|cod|huevos?|salm[oó]n|res|pollo|pavo|bacalao)\b/i],
  ['iron', /\b(beef|lentils?|beans?|chickpeas?|tofu|spinach|turkey|sardines?|pumpkin seeds|res|lentejas?|frijoles?|garbanzos?|espinacas?|pavo|sardinas?|semillas de calabaza)\b/i],
  ['calcium', /\b(yogurt|milk|cheese|cheddar|mozzarella|parmesan|kefir|tofu|sardines?|leche|queso|k[eé]fir|sardinas?)\b/i],
  ['fiber', /\b(beans?|lentils?|chickpeas?|oats|chia|quinoa|whole[- ](?:wheat|grain)|berries|avocado|sweet potato|frijoles?|lentejas?|garbanzos?|avena|ch[ií]a|integral|moras|fresas|aguacate|camote)\b/i],
  ['fish', /\b(salmon|sardines?|trout|salm[oó]n|sardinas?|trucha)\b/i],
];
/** "Black beans" are beans; "green beans" and "vanilla bean" aren't. Coconut milk has next to no calcium. */
const NOT_THOSE = /\b(green beans?|vanilla beans?|coconut milk|leche de coco|ejotes|peanut butter)\b/gi;

/** What a dish the AI made brings, out of what her stage leans on (and fish, for its omega-3). At most three. */
export function ideaBrings(idea: { name: string; ingredients: readonly string[] }, stage: MoveStage, feeding: boolean): (StageNutrient | 'fish')[] {
  const words = [idea.name, ...idea.ingredients].join(' \n ').replace(NOT_THOSE, ' ');
  const kinds = stageNutrients(stage, feeding);
  return BRINGS_WORDS.filter(([what, re]) => (what === 'fish' || kinds.includes(what)) && re.test(words))
    .map(([what]) => what)
    .slice(0, 3);
}

const LEFT_OUT_WORDS: Partial<Record<LeaveOut, RegExp>> = {
  smells: /\b(salmon|tuna|sardines?|cod|shrimp|fish|garlic|onions?|curry|kale|cabbage|broccoli|sausage|salm[oó]n|at[uú]n|sardinas?|bacalao|camar[oó]n(?:es)?|pescado|ajo|cebollas?|repollo|br[oó]coli|salchichas?)\b/i,
  meat: /\b(beef|turkey|sausage|pork|ham|bacon|steak|lamb|res|pavo|salchichas?|cerdo|jam[oó]n|tocino|bistec|cordero|carne)\b/i,
  chicken: /\b(chicken|pollo)\b/i,
  eggs: /\b(eggs?|egg whites?|huevos?|claras?)\b/i,
  fish: /\b(salmon|tuna|sardines?|cod|shrimp|fish|tilapia|trout|halibut|crab|salm[oó]n|at[uú]n|sardinas?|bacalao|camar[oó]n(?:es)?|pescado|trucha|cangrejo)\b/i,
  dairy: /\b(milk|cheese|yogurt|cheddar|mozzarella|parmesan|feta|kefir|cream|butter|leche|quesos?|k[eé]fir|crema|mantequilla|parmesano)\b/i,
};
const NOT_DAIRY = /\b((?:coconut|soy|oat|almond) (?:milk|cream|yogurt)|(?:peanut|almond|nut) butter|butter (?:lettuce|beans?)|leche de (?:coco|soya|avena|almendras?)|crema de (?:cacahuate|almendras?|coco))\b/gi;

/** The AI writes in her language, and needsNoHeat only reads English. */
const COOKED_ES = /\b(coc[ií]n|cuece|calient|caliéntal|hornea|horno|hierv|herv|fr[ií]e|sofr|saltea|dora\b|tuest|asa\b|sart[eé]n|olla|parrilla|microondas|vapor|derrit)/i;

/** What her way of eating never has, out of the same list. */
function neverHas({ diet, avoid }: Pick<RecipePrefs, 'diet' | 'avoid'>): LeaveOut[] {
  const plants = diet === 'vegetarian' || diet === 'vegan';
  const never: LeaveOut[] = [];
  if (plants || diet === 'pescatarian') never.push('meat', 'chicken');
  if (plants || avoid.includes('fish')) never.push('fish');
  if (diet === 'vegan' || avoid.includes('eggs')) never.push('eggs');
  if (diet === 'vegan' || avoid.includes('dairy')) never.push('dairy');
  return never;
}

/** Whether a dish the AI made keeps to how she eats and to what she's leaving out for now. */
export function ideaSuits(idea: { name: string; minutes: number; ingredients: readonly string[]; steps: readonly string[] }, prefs: Pick<RecipePrefs, 'diet' | 'avoid' | 'leaveOut' | 'notNow'>, mild: boolean): boolean {
  const notNow = [...(prefs.notNow ?? []), ...neverHas(prefs)];
  const words = [idea.name, ...idea.ingredients].join(' \n ').replace(NOT_DAIRY, ' ');
  if ((mild || notNow.includes('spicy')) && isSpicyDish(words)) return false;
  if (notNow.includes('longCook') && idea.minutes > LONG_COOK_MIN) return false;
  if (notNow.includes('hotFood') && (!needsNoHeat({ steps: idea.steps }) || idea.steps.some((s) => COOKED_ES.test(s)))) return false;
  if ((prefs.leaveOut ?? []).some((food) => mentionsFood(words, food))) return false;
  return !notNow.some((l) => LEFT_OUT_WORDS[l]?.test(words));
}

/** What today asks for: her check-in's answers count for today only. */
export const needsFor = (when: 'today' | 'tomorrow', needs: readonly Need[]): readonly Need[] => (when === 'today' ? needs : ['good']);
