// Menu Scan: whether a dish on a menu clearly doesn't suit how someone eats (a
// vegan and a steak, raw fish while pregnant). It only keeps a dish out of
// today's three. The full menu still shows it, and nothing here ever says a dish
// is safe or free of anything: a menu doesn't list everything in the kitchen.

import type { MenuDish, MenuTag } from './menuScan.ts';
import type { Avoid, Diet, Practice } from './personal.ts';
import { riskyWhilePregnant } from './safeFoods.ts';

/** The same shape as Eating out's EatingPrefs. */
export interface EatingPrefsLike {
  diet: Diet;
  avoid: readonly Avoid[];
  practices?: readonly Practice[];
  expecting?: boolean;
}

const MEAT: readonly MenuTag[] = ['pork', 'beef', 'lamb', 'poultry'];
const SEAFOOD: readonly MenuTag[] = ['fish', 'shellfish'];

const NOT_ON_DIET: Record<Diet, readonly MenuTag[]> = {
  any: [],
  pescatarian: MEAT,
  vegetarian: [...MEAT, ...SEAFOOD],
  vegan: [...MEAT, ...SEAFOOD, 'dairy', 'eggs'],
};

const NOT_IN_PRACTICE: Record<Practice, readonly MenuTag[]> = {
  kosher: ['pork', 'shellfish'],
  halal: ['pork', 'alcohol'],
  keto: ['starch'],
  low_carb: ['starch'],
  paleo: ['starch', 'gluten', 'dairy', 'soy'],
  mediterranean: [],
  no_pork: ['pork'],
  no_beef: ['beef'],
  no_red_meat: ['pork', 'beef', 'lamb'],
};

/** What a dish's name gives away, for a menu read without tags (they changed how they eat since). English and Spanish. */
const IN_THE_NAME: readonly [MenuTag, RegExp][] = [
  ['pork', /\b(pork|bacon|ham|prosciutto|pepperoni|chorizo|salami|sausage|pancetta|carnitas|al pastor|cerdo|tocino|jamon|salchicha|puerco)\b/],
  ['beef', /\b(beef|steak|brisket|sirloin|ribeye|veal|carne asada|barbacoa|res|bistec|arrachera|ternera)\b/],
  ['lamb', /\b(lamb|mutton|goat|birria|cordero|borrego)\b/],
  ['poultry', /\b(chicken|turkey|duck|wings|pollo|pavo|pato|alitas)\b/],
  ['fish', /\b(fish|salmon|tuna|cod|trout|halibut|tilapia|anchov(y|ies)|sardines?|sushi|sashimi|ceviche|pescado|atun|bacalao|trucha|anchoas)\b/],
  ['shellfish', /\b(shrimps?|prawns?|crab|lobster|clams?|mussels?|oysters?|scallops?|calamari|camaron(es)?|cangrejo|langosta|almejas|mejillones|ostiones|mariscos)\b/],
  ['dairy', /\b(cheese|cheesy|milk|yogurt|butter|cream|creamy|mozzarella|parmesan|cheddar|feta|ricotta|alfredo|queso|leche|crema|mantequilla|yogur)\b/],
  ['eggs', /\b(eggs?|omelet(te)?|frittata|quiche|benedict|huevos?|tortilla espanola)\b/],
  ['gluten', /\b(bread|toast|pasta|spaghetti|linguine|lasagna|ravioli|noodles?|pizza|burger|sandwich|sub|pancakes?|waffles?|bagel|croissant|cake|pan|torta|fideos|hamburguesa|pastel)\b/],
  ['nuts', /\b(peanuts?|almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|satay|cacahuates?|almendras?|nuez|nueces|pistaches?)\b/],
  ['soy', /\b(soy|tofu|tempeh|edamame|miso|teriyaki|soya)\b/],
  ['alcohol', /\b(wine|beer|rum|vodka|whiskey|bourbon|tequila|marsala|vino|cerveza|ron)\b/],
  ['starch', /\b(rice|pasta|spaghetti|linguine|lasagna|ravioli|bread|toast|tortilla|burrito|wrap|sandwich|burger|pizza|noodles?|potato(es)?|fries|pancakes?|waffles?|bagel|oatmeal|arroz|pan|torta|papas?|fideos|avena)\b/],
];

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function whatsInIt(dish: MenuDish): ReadonlySet<MenuTag> {
  if (dish.contains) return new Set(dish.contains);
  const name = plain(`${dish.name} ${dish.original_name ?? ''}`);
  return new Set(IN_THE_NAME.flatMap(([tag, words]) => (words.test(name) ? [tag] : [])));
}

/** Whether what Claude is asked has to include what's in each dish. Nobody's reason is ever sent, only the question. */
export function needsTags(eater: EatingPrefsLike): boolean {
  return eater.diet !== 'any' || eater.avoid.length > 0 || (eater.practices ?? []).some((p) => NOT_IN_PRACTICE[p].length > 0) || eater.expecting === true;
}

/** False when a dish clearly doesn't suit them. */
export function eaterCanHave(dish: MenuDish, eater: EatingPrefsLike): boolean {
  const has = whatsInIt(dish);
  const out = [...NOT_ON_DIET[eater.diet], ...eater.avoid, ...(eater.practices ?? []).flatMap((p) => NOT_IN_PRACTICE[p])];
  if (out.some((tag) => has.has(tag))) return false;
  if ((eater.practices ?? []).includes('kosher') && has.has('dairy') && MEAT.some((m) => has.has(m))) return false;
  if (eater.expecting && (has.has('raw') || has.has('alcohol') || riskyWhilePregnant(`${dish.name}. ${dish.original_name ?? ''}`))) return false;
  return true;
}
