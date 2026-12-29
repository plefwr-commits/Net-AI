// Women part 1: iron, calcium and fiber, the three most women fall short on.
//
// Meals don't carry milligrams of iron or calcium (most food labels and photos
// can't say), so the app never makes up a number. It counts the days with a food
// that's rich in each, found by name, and says what the official daily amounts
// are. Fiber is in grams, like everywhere else in the app (Stage 43).
//
// The amounts are the US recommended daily ones from the National Institutes of
// Health's Office of Dietary Supplements (iron and calcium fact sheets).

import { mentionsFood } from './coachMemory.ts';
import { addDays } from './days.ts';
import { DISH_BRINGS } from './dishNutrition.ts';
import { type Avoid, type Diet, type Practice, suitsDiet, suitsPractices } from './personal.ts';
import type { RecipePrefs } from './recipes.ts';
import { STAGE_DISHES } from './stageDishes.ts';
import type { LocalDate, Sex } from './types.ts';

export const MINERALS = ['iron', 'calcium'] as const;
export type Mineral = (typeof MINERALS)[number];

// ---------- the official daily amounts

export interface DailyAmount {
  min: number;
  max: number;
}

const exactly = (mg: number): DailyAmount => ({ min: mg, max: mg });

/**
 * The recommended iron in milligrams. The app only knows "pregnant or
 * breastfeeding", and those two are far apart, so both ends are given. Someone
 * who'd rather not say gets the range for their age.
 */
export function ironAmount(who: { sex: Sex; age: number; pregnantOrBreastfeeding: boolean }): DailyAmount {
  if (who.sex !== 'male' && who.pregnantOrBreastfeeding) return { min: who.age < 19 ? 10 : 9, max: 27 };
  const woman = who.age < 19 ? 15 : who.age <= 50 ? 18 : 8;
  const man = who.age < 19 ? 11 : 8;
  if (who.sex === 'female') return exactly(woman);
  if (who.sex === 'male') return exactly(man);
  return { min: Math.min(woman, man), max: Math.max(woman, man) };
}

/** The recommended calcium in milligrams. */
export function calciumAmount(who: { sex: Sex; age: number }): DailyAmount {
  if (who.age < 19) return exactly(1300);
  if (who.age <= 50) return exactly(1000);
  if (who.age > 70 || who.sex === 'female') return exactly(1200);
  return who.sex === 'male' ? exactly(1000) : { min: 1000, max: 1200 };
}

// ---------- foods that bring plenty

export interface NutrientFood {
  key: string;
  en: string;
  es: string;
  brings: readonly Mineral[];
  diet: Diet;
  contains: readonly Avoid[];
  /** Best left out while pregnant (raw shellfish; liver's vitamin A). */
  notExpecting?: true;
  /** What finds it in a meal's name, English and Spanish, lowercase with no accents. */
  words: string;
}

export const NUTRIENT_FOODS: readonly NutrientFood[] = [
  // ---- iron
  { key: 'beef', en: 'Beef', es: 'Carne de res', brings: ['iron'], diet: 'any', contains: [], words: 'beef|steaks?|brisket|sirloin|burgers?|cheeseburgers?|hamburgers?|bulgogi|carne asada|bistec|bistek|arrachera|churrasco|picadillo|ropa vieja|hamburguesas?|carne de res|res molida|carne molida' },
  { key: 'lamb', en: 'Lamb', es: 'Cordero', brings: ['iron'], diet: 'any', contains: [], words: 'lamb|cordero' },
  { key: 'liver', en: 'Liver', es: 'Hígado', brings: ['iron'], diet: 'any', contains: [], notExpecting: true, words: 'liver|higado|higaditos' },
  { key: 'clams', en: 'Clams, mussels or oysters', es: 'Almejas, mejillones u ostiones', brings: ['iron'], diet: 'pescatarian', contains: ['shellfish'], notExpecting: true, words: 'clams?|mussels?|oysters?|almejas?|mejillones|ostiones|ostras' },
  { key: 'sardines', en: 'Sardines', es: 'Sardinas', brings: ['iron', 'calcium'], diet: 'pescatarian', contains: ['fish'], words: 'sardines?|sardinas?' },
  { key: 'lentils', en: 'Lentils', es: 'Lentejas', brings: ['iron'], diet: 'vegan', contains: [], words: 'lentils?|lentejas?|dal|daal|dahl' },
  { key: 'chickpeas', en: 'Chickpeas', es: 'Garbanzos', brings: ['iron'], diet: 'vegan', contains: [], words: 'chickpeas?|garbanzos?|chana' },
  { key: 'beans', en: 'Beans', es: 'Frijoles', brings: ['iron'], diet: 'vegan', contains: [], words: 'beans?|frijol(?:es)?|habichuelas|alubias|porotos|gallo pinto|feijoada' },
  { key: 'tofu', en: 'Tofu', es: 'Tofu', brings: ['iron', 'calcium'], diet: 'vegan', contains: ['soy'], words: 'tofu' },
  { key: 'edamame', en: 'Edamame', es: 'Edamame', brings: ['iron'], diet: 'vegan', contains: ['soy'], words: 'edamames?|tempeh|soybeans?' },
  { key: 'spinach', en: 'Spinach or chard', es: 'Espinaca o acelga', brings: ['iron'], diet: 'vegan', contains: [], words: 'spinach|espinacas?|saag|palak|chard|acelgas?' },
  { key: 'cereal', en: 'Fortified cereal', es: 'Cereal fortificado', brings: ['iron'], diet: 'vegan', contains: ['gluten'], words: 'cereal|cheerios|bran flakes' },
  { key: 'quinoa', en: 'Quinoa', es: 'Quinoa', brings: ['iron'], diet: 'vegan', contains: [], words: 'quinoa|quinua' },
  { key: 'pumpkin-seeds', en: 'Pumpkin seeds', es: 'Pepitas de calabaza', brings: ['iron'], diet: 'vegan', contains: [], words: 'pumpkin seeds?|pepitas' },
  { key: 'cashews', en: 'Cashews', es: 'Nueces de la India', brings: ['iron'], diet: 'vegan', contains: ['nuts'], words: 'cashews?|nuez de la india|nueces de la india|maranon' },
  // ---- calcium
  { key: 'yogurt', en: 'Yogurt', es: 'Yogur', brings: ['calcium'], diet: 'vegetarian', contains: ['dairy'], words: 'yogurts?|yogur(?:es)?|skyr|kefir|lassi|parfait' },
  { key: 'milk', en: 'Milk', es: 'Leche', brings: ['calcium'], diet: 'vegetarian', contains: ['dairy'], words: 'milk|lattes?|cappuccinos?|leche|licuado' },
  { key: 'cheese', en: 'Cheese', es: 'Queso', brings: ['calcium'], diet: 'vegetarian', contains: ['dairy'], words: 'cheeses?|cheesy|cheeseburgers?|mozzarella|cheddar|parmesan|ricotta|feta|paneer|quesos?|quesadillas?|pizzas?|lasagnas?|lasanas?|mac and cheese|mac & cheese' },
  { key: 'fortified-milk', en: 'Fortified soy or almond milk', es: 'Leche de soya o almendra fortificada', brings: ['calcium'], diet: 'vegan', contains: ['soy', 'nuts'], words: '(?:soy|almond|oat) milk|leche de (?:soya|almendras?|avena)' },
  { key: 'kale', en: 'Kale', es: 'Kale', brings: ['calcium'], diet: 'vegan', contains: [], words: 'kale|col rizada' },
  { key: 'bok-choy', en: 'Bok choy', es: 'Bok choy', brings: ['calcium'], diet: 'vegan', contains: [], words: 'bok choy|pak choi' },
  { key: 'collards', en: 'Collard greens', es: 'Col berza', brings: ['calcium'], diet: 'vegan', contains: [], words: 'collards?|collard greens|berza' },
  { key: 'chia', en: 'Chia seeds', es: 'Semillas de chía', brings: ['calcium'], diet: 'vegan', contains: [], words: 'chia' },
  { key: 'canned-salmon', en: 'Canned salmon with bones', es: 'Salmón en lata con espinas', brings: ['calcium'], diet: 'pescatarian', contains: ['fish'], words: 'canned salmon|salmon en lata|salmon enlatado' },
];

/** Wordings that hold one of those words but aren't that food: blanked before looking. */
const NOT_THESE =
  /\b(?:(?:turkey|chicken|salmon|veggie|vegetable|vegan|plant|impossible|beyond|black bean|shrimp|fish) (?:burgers?|cheeseburgers?)|hamburguesas? (?:de (?!res)\w+|vegetariana|vegana)|green beans?|string beans?|vanilla beans?|coffee beans?|jelly beans?|cocoa beans?|(?:tuna|cauliflower|portobello|mushroom|ham|chicken|salmon) steaks?|coconut milk|leche de coco|rice milk|leche de arroz|milk chocolate|chocolate con leche|dulce de leche|cream cheese|queso crema|vegan cheese|cheese crackers?|cheese puffs?|cereal bars?|barras? de cereal)\b/g;

const FINDERS = NUTRIENT_FOODS.map((food) => ({ food, re: new RegExp(`(?:^|[^a-z0-9])(?:${food.words})(?![a-z0-9])`) }));

function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** The foods in a meal's name (or a dish's ingredients) that are rich in iron or calcium. */
export function nutrientFoodsIn(text: string): NutrientFood[] {
  const clean = plain(text).replace(NOT_THESE, (m) => {
    // "Black bean burger" isn't beef, but it is beans.
    return m.startsWith('black bean') ? 'black bean' : ' ';
  });
  const found = FINDERS.filter(({ re }) => re.test(clean)).map(({ food }) => food);
  // "Soy milk" is the fortified one, not a glass of milk too.
  return found.some((f) => f.key === 'fortified-milk') ? found.filter((f) => f.key !== 'milk') : found;
}

/**
 * The app's own recipes that bring plenty: 3mg or more of iron, or 200mg or more
 * of calcium a serving, worked out from each one's ingredients and amounts.
 */
const DISHES: Record<string, readonly Mineral[]> = {
  'yogurt-power-bowl': ['calcium'],
  'spinach-feta-scramble': ['iron', 'calcium'],
  'protein-overnight-oats': ['calcium'],
  'breakfast-burrito': ['iron'],
  'tofu-scramble': ['iron', 'calcium'],
  'chia-protein-pudding': ['iron', 'calcium'],
  'huevos-rancheros-bowl': ['iron'],
  'arepa-breakfast-stack': ['iron', 'calcium'],
  'shakshuka-feta': ['iron', 'calcium'],
  'mangu-breakfast-plate': ['calcium'],
  'chicken-burrito-bowl': ['iron'],
  'tuna-white-bean-salad': ['iron'],
  'turkey-hummus-wrap': ['iron'],
  'shrimp-quinoa-bowl': ['iron'],
  'lentil-egg-salad': ['iron'],
  'black-bean-quinoa-bowl': ['iron'],
  'chickpea-salad-sandwich': ['iron'],
  'egg-fried-rice-edamame': ['iron'],
  'gochujang-chicken-lettuce-wraps': ['iron'],
  'turkey-chili': ['iron'],
  'beef-tacos': ['iron'],
  'garlic-shrimp-pasta': ['iron'],
  'peanut-tofu-noodles': ['iron', 'calcium'],
  'lentil-bolognese': ['iron'],
  'korean-beef-bibimbap': ['iron'],
  'jerk-chicken-rice-peas': ['iron'],
  'chickpea-tofu-masala': ['iron', 'calcium'],
  'banana-protein-shake': ['calcium'],
  'sea-salt-edamame': ['iron'],
  'turkey-roll-ups': ['calcium'],
  'yogurt-ranch-dip': ['calcium'],
  'street-corn-yogurt-cup': ['calcium'],
};

/** The same for the family dinners (familyDinners.ts), which only turn up when dinner is decided for a table. */
const FAMILY_DISHES: Record<string, readonly Mineral[]> = {
  'turkey-meatball-spaghetti': ['iron'],
  'chicken-quesadillas': ['calcium'],
  'black-bean-sweet-potatoes': ['iron'],
  'breakfast-for-dinner': ['iron'],
};

/** From this much a serving, a dish is said to bring plenty. */
export const PLENTY_MG: Record<Mineral, number> = { iron: 3, calcium: 200 };

/** The dishes for her stage, from their worked-out amounts (dishNutrition.ts). */
const STAGE_MINERALS: Record<string, readonly Mineral[]> = Object.fromEntries(
  STAGE_DISHES.map(({ key }) => [key, MINERALS.filter((m) => DISH_BRINGS[key][m] >= PLENTY_MG[m])]),
);

export function dishNutrients(recipeKey: string): readonly Mineral[] {
  return DISHES[recipeKey] ?? FAMILY_DISHES[recipeKey] ?? STAGE_MINERALS[recipeKey] ?? [];
}

export const DISHES_WITH_MINERALS: readonly string[] = [...Object.keys(DISHES), ...Object.keys(FAMILY_DISHES)];

// ---------- the last seven days

export interface NutrientMeal {
  date: LocalDate;
  foodName: string;
  fiberG: number;
}

export interface MineralWeek {
  /** Oldest first, today last. */
  days: { date: LocalDate; had: boolean }[];
  daysHad: number;
  /** What counted, most days first. */
  foods: NutrientFood[];
}

export interface FiberWeek {
  days: { date: LocalDate; grams: number; hit: boolean }[];
  /** A day's average, over the days with a meal logged (null with none). */
  averageG: number | null;
}

/** Fewer logged days than this say nothing about a week: "iron on 0 of 7 days" after one breakfast isn't true of anyone. */
export const NUTRIENTS_SAID_FROM = 3;

export interface NutrientWeek {
  iron: MineralWeek;
  calcium: MineralWeek;
  fiber: FiberWeek;
  /** Days with anything logged. */
  loggedDays: number;
}

export function nutrientWeek(meals: readonly NutrientMeal[], today: LocalDate, fiberTargetG: number): NutrientWeek {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const byDay = dates.map((date) => {
    const eaten = meals.filter((m) => m.date === date);
    return { date, eaten, foods: [...new Set(eaten.flatMap((m) => nutrientFoodsIn(m.foodName)))] };
  });
  const mineral = (kind: Mineral): MineralWeek => {
    const count = new Map<NutrientFood, number>();
    const days = byDay.map(({ date, foods }) => {
      const rich = foods.filter((f) => f.brings.includes(kind));
      for (const f of rich) count.set(f, (count.get(f) ?? 0) + 1);
      return { date, had: rich.length > 0 };
    });
    return { days, daysHad: days.filter((d) => d.had).length, foods: [...count].sort((a, b) => b[1] - a[1]).map(([f]) => f) };
  };
  const logged = byDay.filter((d) => d.eaten.length > 0);
  const grams = (d: (typeof byDay)[number]) => Math.round(d.eaten.reduce((n, m) => n + m.fiberG, 0));
  return {
    iron: mineral('iron'),
    calcium: mineral('calcium'),
    fiber: {
      days: byDay.map((d) => ({ date: d.date, grams: grams(d), hit: fiberTargetG > 0 && grams(d) >= fiberTargetG })),
      averageG: logged.length > 0 ? Math.round(logged.reduce((n, d) => n + grams(d), 0) / logged.length) : null,
    },
    loggedDays: logged.length,
  };
}

/** Which of the three they've had least of lately (what a good day's picks lean toward). */
export function shortOn(week: NutrientWeek, fiberTargetG: number): (Mineral | 'fiber')[] {
  if (week.loggedDays === 0) return [];
  const half = week.loggedDays / 2;
  const out: (Mineral | 'fiber')[] = [];
  if (week.iron.daysHad < half) out.push('iron');
  if (week.calcium.daysHad < half) out.push('calcium');
  if (week.fiber.averageG !== null && week.fiber.averageG < fiberTargetG) out.push('fiber');
  return out;
}

/** Foods rich in a mineral they could add: ones that suit how they eat, new ones first, turning over by the day. */
export function mineralFoodsToAdd(
  kind: Mineral,
  had: readonly NutrientFood[],
  prefs: Pick<RecipePrefs, 'diet' | 'avoid' | 'practices' | 'leaveOut' | 'expecting'>,
  dayNumber: number,
  count: number,
): NutrientFood[] {
  const practices: readonly Practice[] = prefs.practices ?? [];
  const open = NUTRIENT_FOODS.filter(
    (f) =>
      f.brings.includes(kind) &&
      suitsDiet(f.diet, prefs.diet) &&
      !f.contains.some((c) => prefs.avoid.includes(c)) &&
      !(prefs.expecting && f.notExpecting) &&
      suitsPractices(f.en, [f.en.toLowerCase()], practices) &&
      !(prefs.leaveOut ?? []).some((food) => mentionsFood(`${f.en} ${f.es}`, food)),
  );
  if (open.length === 0) return [];
  const start = ((dayNumber % open.length) + open.length) % open.length;
  const turned = [...open.slice(start), ...open.slice(0, start)];
  const fresh = turned.filter((f) => !had.includes(f));
  return [...fresh, ...turned.filter((f) => had.includes(f))].slice(0, count);
}
