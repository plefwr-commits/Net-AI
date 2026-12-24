// Stage 49: protein per dollar. What 20 g of protein costs, for a food on the
// shelf and for a whole dish (a Meal idea, a built-in recipe), worked out on the
// phone from typical US store prices. Nothing here calls a server or the AI:
// a dish's ingredient lines are read ("1 cup (225 g) nonfat Greek yogurt"),
// each is matched to a priced food and turned into grams, and the dish's cost
// is shared out over its protein. When too much of a dish can't be priced, or
// the priced foods can't explain where its protein comes from, there is no
// number at all (a wrong price is worse than none).
//
// Prices are what a pack typically costs at a big US grocery store, as sold
// (dried lentils dry, chicken raw, canned beans drained). Anyone can set what
// they pay for a shelf food; that price flows into every dish that uses it.

import { type Avoid, type Diet, type Practice, suitsDiet } from './personal.ts';
import { mentionsFood } from './coachMemory.ts';
import { english } from './contentLanguage.ts';
import { fold, VALUE_NUMBERS_ES, VALUE_WORDS_ES } from './es/foodWords.ts';

export type ValueTier = 'great' | 'good' | 'fair';

/** The protein shelf's foods, cheapest protein first (by typical price). */
export const SHELF_KEYS = [
  'split_peas',
  'wheat_gluten',
  'lentils',
  'dried_beans',
  'peanuts',
  'peanut_butter',
  'oats',
  'milk',
  'pork_loin',
  'chicken_breast',
  'chicken_thighs',
  'egg_whites',
  'eggs',
  'whey',
  'canned_beans',
  'cottage_cheese',
  'chickpeas',
  'tofu',
  'canned_salmon',
  'pea_protein',
  'canned_tuna',
  'soy_milk',
  'greek_yogurt',
  'cheddar',
  'ground_turkey',
  'string_cheese',
  'edamame',
  'ground_beef',
  'sardines',
  'tempeh',
  'shrimp',
  'deli_turkey',
  'salmon',
] as const;
export type ShelfKey = (typeof SHELF_KEYS)[number];

/** The shelf's four rows to filter by. */
export const SHELF_GROUPS = ['plants', 'dairy', 'meat', 'seafood'] as const;
export type ShelfGroup = (typeof SHELF_GROUPS)[number];

/** What kind of food it is, for kosher, halal, keto, paleo and the meats people skip. */
type Kind = 'legume' | 'grain' | 'gluten' | 'nut' | 'soy' | 'dairy' | 'egg' | 'poultry' | 'pork' | 'beef' | 'fish' | 'shellfish' | 'powder';

/** Kitchen measures an ingredient line can use. */
type Unit = 'cup' | 'tbsp' | 'tsp' | 'each' | 'slice' | 'scoop' | 'can' | 'handful' | 'clove' | 'stalk' | 'link';

interface Priced {
  key: string;
  /** Words that name it in an ingredient line. The longest match across all foods wins. */
  words: readonly string[];
  /** USD per 100 g as the line names it (cooked rice cooked, dried lentils dry). */
  usd100?: number;
  /** Priced from another food: cooked lentils are the dried price times 0.4. */
  from?: { key: ShelfKey; factor: number };
  /** Protein per 100 g, in the same form. */
  protein?: number;
  /** Grams in each kitchen measure. A tablespoon is a 16th of a cup when not given. */
  g?: Partial<Record<Unit, number>>;
  /** Grams when the line gives no amount ("Shredded lettuce"). */
  serveG?: number;
  /** A fixed cost for a pinch of something (spices, a splash of hot sauce). */
  flat?: number;
}

interface Shelved extends Priced {
  key: ShelfKey;
  /** The pack it's priced by: its grams and typical US price. */
  pack: { g: number; usd: number };
  protein: number;
  diet: Diet;
  contains: readonly Avoid[];
  kind: Kind;
  group: ShelfGroup;
}

// ---- The shelf: protein foods, priced by the pack ----------------------------

const SHELF: readonly Shelved[] = [
  { key: 'split_peas', words: ['split peas', 'split pea'], pack: { g: 454, usd: 1.29 }, protein: 24, diet: 'vegan', contains: [], kind: 'legume', group: 'plants', g: { cup: 197 } },
  {
    key: 'wheat_gluten',
    words: ['vital wheat gluten', 'wheat gluten', 'seitan'],
    pack: { g: 624, usd: 6.99 },
    protein: 75,
    diet: 'vegan',
    contains: ['gluten'],
    kind: 'gluten',
    group: 'plants',
    g: { cup: 104 },
  },
  { key: 'lentils', words: ['dried lentils', 'dry lentils', 'lentils', 'lentil', 'red lentils'], pack: { g: 454, usd: 1.69 }, protein: 24, diet: 'vegan', contains: [], kind: 'legume', group: 'plants', g: { cup: 192 } },
  {
    key: 'dried_beans',
    words: ['dried beans', 'dry beans', 'dried black beans', 'dried pinto beans', 'dried kidney beans'],
    pack: { g: 454, usd: 1.79 },
    protein: 21.6,
    diet: 'vegan',
    contains: [],
    kind: 'legume',
    group: 'plants',
    g: { cup: 194 },
  },
  { key: 'peanuts', words: ['peanuts', 'peanut'], pack: { g: 454, usd: 2.99 }, protein: 24, diet: 'vegan', contains: ['nuts'], kind: 'nut', group: 'plants', g: { cup: 146, handful: 28 } },
  { key: 'peanut_butter', words: ['peanut butter'], pack: { g: 454, usd: 3.29 }, protein: 25, diet: 'vegan', contains: ['nuts'], kind: 'nut', group: 'plants', g: { tbsp: 16, cup: 256 } },
  { key: 'oats', words: ['rolled oats', 'oats', 'oatmeal', 'old-fashioned oats', 'steel-cut oats', 'quick oats'], pack: { g: 1190, usd: 4.49 }, protein: 13, diet: 'vegan', contains: ['gluten'], kind: 'grain', group: 'plants', g: { cup: 80 } },
  { key: 'milk', words: ['milk', 'skim milk', '1% milk', '2% milk', 'whole milk', 'low-fat milk'], pack: { g: 3900, usd: 3.89 }, protein: 3.4, diet: 'vegetarian', contains: ['dairy'], kind: 'dairy', group: 'dairy', g: { cup: 245 } },
  { key: 'pork_loin', words: ['pork loin', 'pork tenderloin', 'pork chop', 'pork chops', 'pork'], pack: { g: 454, usd: 2.99 }, protein: 21, diet: 'any', contains: [], kind: 'pork', group: 'meat', g: { each: 150 } },
  {
    key: 'chicken_breast',
    words: ['chicken breast', 'chicken breasts', 'chicken', 'chicken tenders', 'chicken tenderloins'],
    pack: { g: 454, usd: 3.99 },
    protein: 23,
    diet: 'any',
    contains: [],
    kind: 'poultry',
    group: 'meat',
    g: { each: 225, cup: 140 },
  },
  { key: 'chicken_thighs', words: ['chicken thighs', 'chicken thigh', 'boneless chicken thighs'], pack: { g: 454, usd: 3.49 }, protein: 19, diet: 'any', contains: [], kind: 'poultry', group: 'meat', g: { each: 110 } },
  { key: 'egg_whites', words: ['egg whites', 'egg white', 'liquid egg whites'], pack: { g: 907, usd: 3.99 }, protein: 10.5, diet: 'vegetarian', contains: ['eggs'], kind: 'egg', group: 'dairy', g: { cup: 243, each: 33 } },
  { key: 'eggs', words: ['eggs', 'egg', 'hard-boiled eggs', 'hard-boiled egg', 'boiled eggs', 'large eggs'], pack: { g: 600, usd: 3.29 }, protein: 12.6, diet: 'vegetarian', contains: ['eggs'], kind: 'egg', group: 'dairy', g: { each: 50 } },
  { key: 'whey', words: ['whey protein', 'whey', 'protein powder', 'whey isolate'], pack: { g: 907, usd: 29.99 }, protein: 75, diet: 'vegetarian', contains: ['dairy'], kind: 'powder', group: 'dairy', g: { scoop: 30 } },
  {
    key: 'canned_beans',
    words: ['black beans', 'white beans', 'kidney beans', 'pinto beans', 'cannellini beans', 'navy beans', 'canned beans', 'refried beans', 'beans'],
    pack: { g: 260, usd: 0.99 },
    protein: 8,
    diet: 'vegan',
    contains: [],
    kind: 'legume',
    group: 'plants',
    g: { cup: 172, can: 260 },
  },
  { key: 'cottage_cheese', words: ['cottage cheese', 'low-fat cottage cheese'], pack: { g: 680, usd: 3.49 }, protein: 11, diet: 'vegetarian', contains: ['dairy'], kind: 'dairy', group: 'dairy', g: { cup: 226 } },
  { key: 'chickpeas', words: ['chickpeas', 'chickpea', 'garbanzo beans', 'garbanzos'], pack: { g: 260, usd: 1.09 }, protein: 8.9, diet: 'vegan', contains: [], kind: 'legume', group: 'plants', g: { cup: 164, can: 260 } },
  { key: 'tofu', words: ['tofu', 'firm tofu', 'extra-firm tofu', 'silken tofu'], pack: { g: 397, usd: 2.29 }, protein: 11, diet: 'vegan', contains: ['soy'], kind: 'soy', group: 'plants', g: { cup: 250 } },
  { key: 'canned_salmon', words: ['canned salmon', 'can salmon', 'pink salmon'], pack: { g: 418, usd: 3.99 }, protein: 19, diet: 'pescatarian', contains: ['fish'], kind: 'fish', group: 'seafood', g: { can: 418, cup: 220 } },
  { key: 'pea_protein', words: ['pea protein', 'plant protein', 'vegan protein powder', 'plant-based protein powder'], pack: { g: 907, usd: 34.99 }, protein: 75, diet: 'vegan', contains: [], kind: 'powder', group: 'plants', g: { scoop: 30 } },
  { key: 'canned_tuna', words: ['tuna', 'canned tuna', 'chunk light tuna'], pack: { g: 142, usd: 1.19 }, protein: 16, diet: 'pescatarian', contains: ['fish'], kind: 'fish', group: 'seafood', g: { can: 142, cup: 160 } },
  { key: 'soy_milk', words: ['soy milk', 'soymilk'], pack: { g: 1890, usd: 3.49 }, protein: 3.3, diet: 'vegan', contains: ['soy'], kind: 'soy', group: 'plants', g: { cup: 243 } },
  {
    key: 'greek_yogurt',
    words: ['greek yogurt', 'nonfat greek yogurt', 'plain greek yogurt', 'skyr', 'yogurt', 'plain yogurt'],
    pack: { g: 907, usd: 5.49 },
    protein: 10,
    diet: 'vegetarian',
    contains: ['dairy'],
    kind: 'dairy',
    group: 'dairy',
    g: { cup: 245, each: 150 },
  },
  { key: 'cheddar', words: ['cheddar', 'shredded cheddar', 'cheddar cheese', 'cheese', 'shredded cheese', 'mozzarella', 'monterey jack', 'swiss cheese'], pack: { g: 227, usd: 3.49 }, protein: 25, diet: 'vegetarian', contains: ['dairy'], kind: 'dairy', group: 'dairy', g: { cup: 113, slice: 21 } },
  { key: 'ground_turkey', words: ['ground turkey', 'lean ground turkey', 'turkey mince', 'turkey'], pack: { g: 454, usd: 5.49 }, protein: 19, diet: 'any', contains: [], kind: 'poultry', group: 'meat', g: { cup: 225 } },
  { key: 'string_cheese', words: ['string cheese', 'cheese stick', 'cheese sticks'], pack: { g: 336, usd: 5.49 }, protein: 25, diet: 'vegetarian', contains: ['dairy'], kind: 'dairy', group: 'dairy', g: { each: 28 } },
  { key: 'edamame', words: ['edamame', 'shelled edamame'], pack: { g: 340, usd: 2.49 }, protein: 11, diet: 'vegan', contains: ['soy'], kind: 'soy', group: 'plants', g: { cup: 155 } },
  { key: 'ground_beef', words: ['ground beef', 'lean ground beef', 'beef', 'lean beef', 'beef mince'], pack: { g: 454, usd: 6.49 }, protein: 21, diet: 'any', contains: [], kind: 'beef', group: 'meat', g: { cup: 225 } },
  { key: 'sardines', words: ['sardines', 'sardine'], pack: { g: 106, usd: 1.99 }, protein: 25, diet: 'pescatarian', contains: ['fish'], kind: 'fish', group: 'seafood', g: { can: 106 } },
  { key: 'tempeh', words: ['tempeh'], pack: { g: 227, usd: 3.49 }, protein: 19, diet: 'vegan', contains: ['soy'], kind: 'soy', group: 'plants', g: { cup: 166 } },
  { key: 'shrimp', words: ['shrimp', 'prawns', 'prawn'], pack: { g: 454, usd: 7.99 }, protein: 20, diet: 'pescatarian', contains: ['shellfish'], kind: 'shellfish', group: 'seafood', g: { cup: 145 } },
  {
    key: 'deli_turkey',
    words: ['sliced turkey', 'deli turkey', 'turkey breast', 'sliced turkey breast', 'turkey slices', 'deli meat'],
    pack: { g: 454, usd: 7.99 },
    protein: 18,
    diet: 'any',
    contains: [],
    kind: 'poultry',
    group: 'meat',
    g: { slice: 28 },
  },
  { key: 'salmon', words: ['salmon', 'salmon fillet', 'salmon fillets'], pack: { g: 454, usd: 9.99 }, protein: 20, diet: 'pescatarian', contains: ['fish'], kind: 'fish', group: 'seafood', g: { each: 170 } },
];

// ---- Everything else a dish uses ---------------------------------------------

const PANTRY: readonly Priced[] = [
  // Cooked forms of shelf foods
  { key: 'lentils_cooked', words: ['cooked lentils'], from: { key: 'lentils', factor: 0.4 }, protein: 9, g: { cup: 198 } },
  { key: 'beans_cooked', words: ['cooked beans', 'cooked black beans'], from: { key: 'dried_beans', factor: 0.4 }, protein: 8.7, g: { cup: 172 } },
  { key: 'chicken_cooked', words: ['cooked chicken', 'cooked chicken breast', 'grilled chicken', 'rotisserie chicken', 'shredded chicken', 'grilled chicken breast'], from: { key: 'chicken_breast', factor: 1.33 }, protein: 31, g: { cup: 140 } },
  { key: 'white_fish', words: ['white fish', 'cod', 'tilapia', 'pollock', 'haddock', 'fish fillet', 'fish fillets', 'fish'], usd100: 1.32, protein: 20, g: { each: 140 } },
  { key: 'steak', words: ['steak', 'sirloin', 'flank steak', 'skirt steak', 'beef strips', 'lamb'], usd100: 2.2, protein: 26, g: { each: 225 } },
  { key: 'smoked_salmon', words: ['smoked salmon', 'lox'], usd100: 4.42, protein: 18 },
  { key: 'turkey_sausage', words: ['turkey sausage', 'chicken sausage', 'sausage', 'sausages'], usd100: 1.6, protein: 14, g: { link: 25, each: 25 } },
  { key: 'bacon', words: ['bacon', 'turkey bacon'], usd100: 1.3, protein: 30, g: { slice: 10 } },
  { key: 'ham', words: ['ham', 'sliced ham'], usd100: 1.5, protein: 16, g: { slice: 28 } },
  { key: 'feta', words: ['feta', 'crumbled feta'], usd100: 2.64, protein: 14, g: { cup: 150 } },
  /** Stage 53: fresh cheeses from the world's kitchens. */
  { key: 'fresh_cheese', words: ['queso fresco', 'cotija', 'paneer', 'halloumi'], usd100: 1.55, protein: 18, g: { cup: 130 } },
  { key: 'parmesan', words: ['parmesan', 'grated parmesan', 'parmigiano'], usd100: 2.2, protein: 36, g: { cup: 100 } },
  { key: 'cream_cheese', words: ['cream cheese', 'light cream cheese'], usd100: 1.23, protein: 6, g: { tbsp: 15 } },
  { key: 'ricotta', words: ['ricotta'], usd100: 0.88, protein: 11, g: { cup: 246 } },
  { key: 'tzatziki', words: ['tzatziki'], usd100: 1.76, protein: 4, g: { tbsp: 15 } },
  { key: 'hummus', words: ['hummus'], usd100: 1.41, protein: 7, g: { tbsp: 15 } },
  { key: 'kefir', words: ['kefir'], usd100: 0.42, protein: 3.6, g: { cup: 243 } },
  { key: 'almond_milk', words: ['almond milk', 'oat milk', 'coconut milk'], usd100: 0.17, protein: 0.5, g: { cup: 240 } },
  { key: 'nutritional_yeast', words: ['nutritional yeast'], usd100: 4.68, protein: 50, g: { tbsp: 5 } },
  { key: 'chia', words: ['chia seeds', 'chia'], usd100: 1.76, protein: 17, g: { tbsp: 12 } },
  { key: 'seeds', words: ['hemp seeds', 'hemp hearts', 'pumpkin seeds', 'sunflower seeds', 'flaxseed', 'ground flaxseed', 'sesame seeds'], usd100: 2.2, protein: 25, g: { tbsp: 10 } },
  { key: 'nuts', words: ['almonds', 'walnuts', 'cashews', 'pecans', 'pistachios', 'mixed nuts', 'almond butter'], usd100: 1.98, protein: 20, g: { cup: 140, handful: 28, tbsp: 16 } },
  // Grains and breads
  { key: 'rice', words: ['rice', 'cooked rice', 'brown rice', 'white rice', 'jasmine rice', 'basmati rice'], usd100: 0.09, protein: 2.7, g: { cup: 158 } },
  { key: 'quinoa', words: ['quinoa', 'cooked quinoa'], usd100: 0.4, protein: 4.4, g: { cup: 185 } },
  { key: 'pasta', words: ['pasta', 'spaghetti', 'penne', 'macaroni', 'whole-wheat pasta', 'noodles', 'egg noodles'], usd100: 0.37, protein: 13, g: { cup: 100 } },
  { key: 'pasta_cooked', words: ['cooked pasta'], usd100: 0.15, protein: 5.5, g: { cup: 140 } },
  { key: 'rice_noodles', words: ['rice noodles', 'soba noodles', 'udon noodles', 'ramen noodles'], usd100: 0.75, protein: 6, g: { cup: 90 } },
  { key: 'bread', words: ['bread', 'toast', 'whole-grain toast', 'whole-grain bread', 'sourdough', 'english muffin'], usd100: 0.5, protein: 12, g: { slice: 40, each: 40 } },
  { key: 'tortilla', words: ['tortilla', 'tortillas', 'wrap', 'wraps', 'flour tortilla', 'whole-wheat tortilla'], usd100: 0.62, protein: 8, g: { each: 70 } },
  { key: 'corn_tortilla', words: ['corn tortillas', 'corn tortilla', 'tostadas', 'taco shells'], usd100: 0.32, protein: 6, g: { each: 26 } },
  { key: 'pita', words: ['pita', 'pita bread', 'flatbread', 'naan'], usd100: 0.83, protein: 9, g: { each: 60 } },
  { key: 'bagel_thin', words: ['bagel thin', 'bagel thins'], usd100: 1.11, protein: 11, g: { each: 45 } },
  { key: 'bagel', words: ['bagel', 'bagels', 'bun', 'buns', 'roll', 'hamburger bun'], usd100: 0.75, protein: 10, g: { each: 90 } },
  { key: 'granola', words: ['granola', 'cereal', 'muesli'], usd100: 1.32, protein: 9, g: { cup: 110 } },
  { key: 'potato', words: ['potato', 'potatoes', 'sweet potato', 'sweet potatoes'], usd100: 0.28, protein: 2, g: { each: 200, cup: 150 } },
  { key: 'arepa', words: ['arepa', 'arepas'], usd100: 0.7, protein: 5, g: { each: 90 } },
  { key: 'plantain', words: ['plantain', 'plantains'], usd100: 0.35, protein: 1.3, g: { each: 180, cup: 150 } },
  { key: 'crackers', words: ['crackers', 'rice cakes', 'rice cake'], usd100: 1.1, protein: 8, g: { each: 9 }, serveG: 30 },
  // Produce
  { key: 'berries', words: ['berries', 'frozen berries', 'blueberries', 'strawberries', 'raspberries', 'mixed berries'], usd100: 0.77, g: { cup: 140 }, serveG: 70 },
  { key: 'banana', words: ['banana', 'bananas'], usd100: 0.23, protein: 1, g: { each: 118 } },
  { key: 'apple', words: ['apple', 'apples', 'pear', 'peach', 'orange', 'kiwi'], usd100: 0.4, g: { each: 180 } },
  { key: 'mango', words: ['mango', 'frozen mango', 'pineapple', 'pineapple chunks', 'grapes', 'cherries'], usd100: 0.45, g: { cup: 165 }, serveG: 80 },
  { key: 'spinach', words: ['spinach', 'baby spinach', 'kale', 'arugula'], usd100: 2.1, protein: 2.9, g: { cup: 30, handful: 30 }, serveG: 30 },
  { key: 'greens', words: ['mixed greens', 'salad greens', 'spring mix', 'romaine'], usd100: 2.8, g: { cup: 30, handful: 30 }, serveG: 40 },
  { key: 'lettuce', words: ['lettuce', 'shredded lettuce', 'iceberg'], usd100: 0.42, g: { cup: 50, each: 600 }, serveG: 50 },
  { key: 'broccoli', words: ['broccoli', 'broccoli florets', 'cauliflower', 'green beans', 'asparagus', 'brussels sprouts'], usd100: 0.55, protein: 2.8, g: { cup: 90 }, serveG: 90 },
  { key: 'mixed_veg', words: ['stir-fry vegetables', 'mixed vegetables', 'frozen vegetables', 'vegetables', 'veggies', 'peas', 'frozen peas', 'corn'], usd100: 0.55, protein: 2.5, g: { cup: 90 }, serveG: 90 },
  { key: 'slaw', words: ['shredded vegetables', 'coleslaw mix', 'shredded cabbage', 'cabbage', 'slaw'], usd100: 0.63, g: { cup: 70 }, serveG: 70 },
  { key: 'cucumber', words: ['cucumber', 'cucumbers', 'cucumber spears', 'zucchini'], usd100: 0.26, g: { each: 300, cup: 120 }, serveG: 75 },
  { key: 'cherry_tomatoes', words: ['cherry tomatoes', 'grape tomatoes'], usd100: 1.0, g: { cup: 150 }, serveG: 75 },
  { key: 'tomato', words: ['tomato', 'tomatoes', 'diced tomatoes'], usd100: 0.44, g: { each: 120, cup: 180 }, serveG: 60 },
  { key: 'canned_tomatoes', words: ['crushed tomatoes', 'canned tomatoes', 'tomato sauce', 'diced canned tomatoes'], usd100: 0.23, g: { cup: 245, can: 794 } },
  { key: 'marinara', words: ['marinara', 'marinara sauce', 'pasta sauce'], usd100: 0.44, g: { cup: 250 } },
  { key: 'onion', words: ['onion', 'onions', 'red onion', 'shallot', 'green onion', 'green onions', 'scallions', 'scallion'], usd100: 0.35, g: { each: 150, cup: 160 }, serveG: 30 },
  { key: 'pepper_veg', words: ['bell pepper', 'bell peppers', 'red pepper', 'green pepper', 'jalapeno', 'peppers'], usd100: 0.86, g: { each: 150, cup: 150 }, serveG: 60 },
  { key: 'mushrooms', words: ['mushrooms', 'mushroom'], usd100: 1.32, g: { cup: 70 }, serveG: 70 },
  { key: 'carrot', words: ['carrot', 'carrots', 'celery', 'carrot and celery sticks', 'baby carrots', 'radishes'], usd100: 0.32, g: { each: 60, cup: 120, stalk: 40 }, serveG: 100 },
  { key: 'avocado', words: ['avocado', 'avocados', 'guacamole'], usd100: 0.83, g: { each: 150, cup: 230 } },
  { key: 'lemon', words: ['lemon', 'lime', 'lemons', 'limes'], usd100: 0.7, g: { each: 90 }, serveG: 45 },
  { key: 'garlic', words: ['garlic', 'minced garlic'], usd100: 1.0, g: { clove: 5, each: 50 }, serveG: 5 },
  { key: 'ginger', words: ['ginger', 'grated ginger', 'fresh ginger'], usd100: 0.88, g: { tsp: 2 }, serveG: 5 },
  { key: 'herbs', words: ['cilantro', 'parsley', 'basil', 'dill', 'mint', 'fresh herbs'], flat: 0.25 },
  // Sauces and the pantry
  { key: 'salsa', words: ['salsa', 'pico de gallo', 'hot sauce', 'sriracha', 'buffalo sauce'], usd100: 0.8, g: { tbsp: 16, cup: 240 }, serveG: 30 },
  { key: 'oil', words: ['olive oil', 'oil', 'sesame oil', 'avocado oil', 'butter', 'cooking spray', 'ghee'], usd100: 1.95, g: { tbsp: 13.5 } },
  { key: 'soy_sauce', words: ['soy sauce', 'tamari', 'coconut aminos', 'fish sauce', 'worcestershire'], usd100: 0.67, g: { tbsp: 16 } },
  { key: 'mayo', words: ['mayo', 'mayonnaise', 'light mayo', 'vegan mayo'], usd100: 0.7, g: { tbsp: 14 } },
  { key: 'dressing', words: ['vinaigrette', 'dressing', 'ranch', 'balsamic', 'vinegar', 'tahini', 'pesto', 'teriyaki sauce', 'bbq sauce', 'barbecue sauce', 'gochujang', 'curry paste', 'harissa', 'miso'], usd100: 0.9, g: { tbsp: 15 } },
  { key: 'mustard', words: ['mustard', 'dijon', 'ketchup', 'capers', 'pickles', 'olives'], usd100: 1.2, g: { tsp: 5, tbsp: 15 }, serveG: 10 },
  { key: 'sweet', words: ['honey', 'maple syrup', 'jam', 'sugar', 'brown sugar', 'agave', 'chocolate chips', 'cocoa powder', 'cocoa'], usd100: 1.5, g: { tsp: 7, tbsp: 21 }, serveG: 10 },
  { key: 'broth', words: ['broth', 'stock', 'chicken broth', 'vegetable broth'], usd100: 0.12, g: { cup: 240 } },
  { key: 'flour', words: ['flour', 'whole-wheat flour', 'almond flour', 'cornstarch', 'breadcrumbs', 'panko'], usd100: 0.25, g: { cup: 125, tbsp: 8 } },
  { key: 'coconut', words: ['shredded coconut', 'coconut flakes'], usd100: 1.1, g: { tbsp: 5 } },
  {
    key: 'spice',
    words: [
      'salt', 'sea salt', 'flaky sea salt', 'black pepper', 'pepper', 'garlic powder', 'onion powder', 'chili powder', 'cumin', 'turmeric', 'paprika', 'smoked paprika', 'cinnamon',
      'oregano', 'italian seasoning', 'taco seasoning', 'ranch seasoning', 'everything bagel seasoning', 'red pepper flakes', 'chili flakes', 'curry powder', 'garam masala',
      'cajun seasoning', 'thyme', 'rosemary', 'vanilla', 'vanilla extract', 'baking powder', 'baking soda', 'spices', 'seasoning', 'lime juice', 'lemon juice',
      'jerk seasoning', 'shawarma seasoning', 'lemongrass', 'minced lemongrass', 'bay leaf', 'bay leaves',
    ],
    flat: 0.05,
  },
  { key: 'free', words: ['water', 'ice', 'ice cubes', 'hot water', 'cold water'], flat: 0 },
];

const SHELF_BY_KEY = new Map<string, Shelved>(SHELF.map((f) => [f.key, f]));
const ALL: readonly Priced[] = [...SHELF, ...PANTRY];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\%]/g, '\\$&');
// Stage 53: each food also answers to its Spanish names ("pechuga de pollo", "frijoles negros").
const MATCHERS = ALL.flatMap((food) =>
  [...food.words, ...(VALUE_WORDS_ES[food.key] ?? [])].map((word) => ({ food, word, re: new RegExp(`(^|[^a-z])${escape(word)}($|[^a-z])`) })),
);

/** The food a line names: the longest name found (so "peanut butter" beats "peanut", "soy milk" beats "milk"). */
function matchFood(text: string): Priced | null {
  const lower = fold(text);
  let best: { food: Priced; length: number } | null = null;
  for (const m of MATCHERS) {
    if (m.word.length > (best?.length ?? 0) && m.re.test(lower)) best = { food: m.food, length: m.word.length };
  }
  return best?.food ?? null;
}

// ---- Prices people set ---------------------------------------------------------

/** What someone pays for a shelf food's pack, in USD, by shelf key. */
export type PriceOverrides = Readonly<Partial<Record<ShelfKey, number>>>;

/** The most anyone can set a pack to (a typo guard). */
export const PACK_PRICE_MAX = 99.99;

export function isShelfKey(v: unknown): v is ShelfKey {
  return typeof v === 'string' && (SHELF_KEYS as readonly string[]).includes(v);
}

/** Cleans a saved set of pack prices: known foods only, positive, at most $99.99, to the cent. */
export function cleanOverrides(v: unknown): Partial<Record<ShelfKey, number>> {
  const out: Partial<Record<ShelfKey, number>> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [key, usd] of Object.entries(v as Record<string, unknown>)) {
    if (!isShelfKey(key) || typeof usd !== 'number' || !Number.isFinite(usd)) continue;
    const cents = Math.round(usd * 100) / 100;
    if (cents > 0 && cents <= PACK_PRICE_MAX) out[key] = cents;
  }
  return out;
}

/** A shelf food's pack: its grams and its typical price. */
export function packOf(key: ShelfKey): { g: number; usd: number } {
  const food = SHELF_BY_KEY.get(key);
  return food ? food.pack : { g: 100, usd: 1 };
}

function usd100(food: Priced, prices: PriceOverrides): number {
  if (food.from) {
    const base = SHELF_BY_KEY.get(food.from.key);
    return base ? usd100(base, prices) * food.from.factor : 0;
  }
  const shelved = SHELF_BY_KEY.get(food.key);
  if (shelved && food === shelved) {
    const usd = prices[shelved.key] ?? shelved.pack.usd;
    return (usd / shelved.pack.g) * 100;
  }
  return food.usd100 ?? 0;
}

// ---- Reading an ingredient line -------------------------------------------------

const UNICODE_FRACTIONS: Record<string, number> = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅛': 0.125 };
const WORD_NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, dozen: 12, ...VALUE_NUMBERS_ES };

const UNIT_WORDS: readonly { re: RegExp; unit: Unit | 'oz' | 'lb' | 'g' | 'kg' | 'ml' | 'flat' | 'piece' }[] = [
  { re: /^fl\.?\s*oz\b\.?/, unit: 'ml' },
  { re: /^(cups?|c|tazas?)\b\.?/, unit: 'cup' },
  { re: /^(tablespoons?|tbsps?|tbs|tbl|cucharadas?|cdas?)\b\.?/, unit: 'tbsp' },
  { re: /^(teaspoons?|tsps?|cucharaditas?|cdtas?)\b\.?/, unit: 'tsp' },
  { re: /^(ounces?|oz|onzas?)\b\.?/, unit: 'oz' },
  { re: /^(pounds?|lbs?|libras?)\b\.?/, unit: 'lb' },
  { re: /^(kilograms?|kg|kilos?|kilogramos?)\b\.?/, unit: 'kg' },
  { re: /^(grams?|g|gramos?|gr)\b\.?/, unit: 'g' },
  { re: /^(milliliters?|ml|mililitros?)\b\.?/, unit: 'ml' },
  { re: /^(scoops?|medidas?)\b/, unit: 'scoop' },
  { re: /^(cans?|tins?|jars?|latas?|frascos?)\b/, unit: 'can' },
  { re: /^(slices?|rebanadas?)\b/, unit: 'slice' },
  { re: /^(handfuls?|punados?|punaditos?)\b/, unit: 'handful' },
  { re: /^(cloves?|dientes?)\b/, unit: 'clove' },
  { re: /^(stalks?|ribs?|tallos?|ramas?)\b/, unit: 'stalk' },
  { re: /^links?\b/, unit: 'link' },
  { re: /^(pieces?|fillets?|breasts?|thighs?|patties|patty|piezas?|filetes?|pechugas?|muslos?)\b/, unit: 'piece' },
  { re: /^(pinch|pinches|dash|dashes|sprinkle|splash|drizzle|squeeze|pizcas?|chorritos?|chorros?|toques?)\b/, unit: 'flat' },
];
const SIZE_WORDS = /^(small|medium|large|big|heaping|heaped|level|scant|generous|extra-large|jumbo|chicos?|chicas?|medianos?|medianas?|grandes?|colmadas?|colmados?|rasas?|ras)\s+/;
const WEIGHT_G: Record<'oz' | 'lb' | 'g' | 'kg' | 'ml', number> = { oz: 28.35, lb: 453.6, g: 1, kg: 1000, ml: 1 };

function parseNumber(s: string): number | null {
  const t = s.trim();
  if (t in UNICODE_FRACTIONS) return UNICODE_FRACTIONS[t];
  const mixedUnicode = /^(\d+)\s*([½⅓⅔¼¾⅛])$/.exec(t);
  if (mixedUnicode) return Number(mixedUnicode[1]) + UNICODE_FRACTIONS[mixedUnicode[2]];
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t);
  if (mixed) return Number(mixed[3]) === 0 ? null : Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const frac = /^(\d+)\/(\d+)$/.exec(t);
  if (frac) return Number(frac[2]) === 0 ? null : Number(frac[1]) / Number(frac[2]);
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const NUMBER = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[½⅓⅔¼¾⅛]|\d+(?:\.\d+)?|[½⅓⅔¼¾⅛]`;
const LEADING = new RegExp(`^(${NUMBER})(?:\\s*(?:-|–|to|a)\\s*(${NUMBER}))?\\s*`);

export interface ParsedLine {
  qty: number | null;
  unit: Unit | 'oz' | 'lb' | 'g' | 'kg' | 'ml' | 'flat' | 'piece' | null;
  /** Grams from a weight in brackets ("1 cup (225 g)"), for one of the unit. */
  bracketG: number | null;
  /** The rest of the line, the food. */
  food: string;
}

/** Splits "1 cup (225 g) nonfat Greek yogurt" into 1, cup, 225 g and the food. */
export function parseIngredient(line: string): ParsedLine {
  // Accents dropped, so Spanish lines read the same however they're typed ("puñado", "atún").
  let rest = fold(line.trim()).replace(/^[-•*]\s*/, '');
  let bracketG: number | null = null;
  const bracket = /\((?:about\s+|aprox\.?\s+|~)?(\d+(?:\.\d+)?)\s*(g|grams?|gramos?|oz|ounces?|onzas?|ml|lbs?|libras?)\b[^)]*\)/.exec(rest);
  if (bracket) {
    const n = Number(bracket[1]);
    const u = bracket[2].startsWith('g') ? 'g' : bracket[2].startsWith('o') ? 'oz' : bracket[2].startsWith('m') ? 'ml' : 'lb';
    bracketG = n * WEIGHT_G[u];
    rest = `${rest.slice(0, bracket.index)} ${rest.slice(bracket.index + bracket[0].length)}`.replace(/\s+/g, ' ').trim();
  }
  let qty: number | null = null;
  const lead = LEADING.exec(rest);
  if (lead) {
    const a = parseNumber(lead[1]);
    const b = lead[2] ? parseNumber(lead[2]) : null;
    qty = a === null ? null : b === null ? a : (a + b) / 2;
    rest = rest.slice(lead[0].length);
  } else {
    const word = /^([a-z]+)\s+/.exec(rest);
    if (word && word[1] in WORD_NUMBERS) {
      qty = WORD_NUMBERS[word[1]];
      rest = rest.slice(word[0].length);
    }
  }
  rest = rest.replace(SIZE_WORDS, '');
  let unit: ParsedLine['unit'] = null;
  for (const u of UNIT_WORDS) {
    const m = u.re.exec(rest);
    if (m) {
      unit = u.unit;
      rest = rest.slice(m[0].length).trim();
      break;
    }
  }
  rest = rest.replace(/^(of|de|del)\s+/, '').trim();
  return { qty, unit, bracketG, food: rest };
}

/** The grams a line puts in the dish. */
function gramsOf(food: Priced, line: ParsedLine): number {
  const n = line.qty ?? 1;
  const g = food.g ?? {};
  const serve = food.serveG ?? 50;
  const unit = line.unit;
  if (unit === 'oz' || unit === 'lb' || unit === 'g' || unit === 'kg' || unit === 'ml') return n * WEIGHT_G[unit];
  if (line.bracketG !== null) return n * line.bracketG;
  if (unit === null || unit === 'piece') return line.qty === null && unit === null ? serve : n * (g.each ?? serve);
  if (unit === 'flat') return serve / 5;
  const direct = g[unit];
  if (direct !== undefined) return n * direct;
  if (unit === 'tbsp') return n * (g.cup !== undefined ? g.cup / 16 : g.tsp !== undefined ? g.tsp * 3 : serve / 2);
  if (unit === 'tsp') return n * (g.tbsp !== undefined ? g.tbsp / 3 : g.cup !== undefined ? g.cup / 48 : serve / 6);
  if (unit === 'cup') return n * (g.tbsp !== undefined ? g.tbsp * 16 : serve * 2);
  return n * serve;
}

export interface PricedLine {
  /** The food matched, or null when nothing on the shelf or in the pantry fits. */
  key: string | null;
  costUsd: number;
  proteinG: number;
}

/** One ingredient line's cost and protein. An unknown line has no key and costs nothing here. */
export function priceLine(line: string, prices: PriceOverrides = {}): PricedLine {
  const parsed = parseIngredient(line);
  const food = matchFood(parsed.food) ?? matchFood(line);
  if (!food) return { key: null, costUsd: 0, proteinG: 0 };
  if (food.flat !== undefined) return { key: food.key, costUsd: food.flat, proteinG: 0 };
  const grams = gramsOf(food, parsed);
  return { key: food.key, costUsd: (grams * usd100(food, prices)) / 100, proteinG: (grams * (food.protein ?? 0)) / 100 };
}

// ---- A dish's value -------------------------------------------------------------

/** Below this much protein, a price per 20 g would mislead. */
export const DISH_MIN_PROTEIN_G = 10;
/** An unknown line's cost: a middling extra. */
const UNKNOWN_LINE_USD = 0.4;
/** At least this share of a dish's lines must be priced. */
const MIN_PRICED_SHARE = 0.7;
/** And the priced foods must explain at least this share of its protein. */
const MIN_PROTEIN_SHARE = 0.5;

const TIERS = {
  /** A whole dish (with its rice and vegetables). */
  dish: { great: 1.0, good: 1.6 },
  /** One food off the shelf. */
  food: { great: 0.75, good: 1.25 },
} as const;

export function valueTier(per20g: number, of: 'dish' | 'food'): ValueTier {
  const t = TIERS[of];
  return per20g <= t.great ? 'great' : per20g <= t.good ? 'good' : 'fair';
}

const cents = (usd: number) => Math.round(usd * 100) / 100;

export interface DishValue {
  /** What one serving costs. */
  costUsd: number;
  /** What 20 g of its protein costs. */
  per20g: number;
  tier: ValueTier;
}

/** What a dish costs per 20 g of protein, or null when it can't be priced well enough. */
export function dishValue(dish: { ingredients: readonly string[]; proteinG: number }, prices: PriceOverrides = {}): DishValue | null {
  // A built-in recipe is priced from its English lines, whatever language it shows in.
  const lines = english(dish).ingredients.filter((l) => l.trim().length > 0);
  if (lines.length === 0 || !(dish.proteinG >= DISH_MIN_PROTEIN_G)) return null;
  const priced = lines.map((l) => priceLine(l, prices));
  const known = priced.filter((p) => p.key !== null);
  if (known.length / lines.length < MIN_PRICED_SHARE) return null;
  const protein = known.reduce((sum, p) => sum + p.proteinG, 0);
  if (protein / dish.proteinG < MIN_PROTEIN_SHARE) return null;
  const cost = known.reduce((sum, p) => sum + p.costUsd, 0) + (lines.length - known.length) * UNKNOWN_LINE_USD;
  if (!(cost > 0)) return null;
  const per20g = cents((cost / dish.proteinG) * 20);
  return { costUsd: cents(cost), per20g, tier: valueTier(per20g, 'dish') };
}

/** The best value among a few dishes (its index), when at least two have a price. */
export function bestValueIndex(values: readonly (DishValue | null)[]): number | null {
  let best = -1;
  let priced = 0;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    if (!v) continue;
    priced += 1;
    if (best < 0 || v.per20g < (values[best] as DishValue).per20g) best = i;
  }
  return priced >= 2 ? best : null;
}

// ---- The shelf --------------------------------------------------------------------

export interface ShelfItem {
  key: ShelfKey;
  group: ShelfGroup;
  /** The pack's price (what they set, or the typical price) and grams. */
  packUsd: number;
  packG: number;
  /** Whether the price is one they set. */
  mine: boolean;
  /** What 20 g of protein costs, and the grams of protein a dollar buys. */
  per20g: number;
  gramsPerDollar: number;
  tier: ValueTier;
}

export interface ShelfPrefs {
  diet: Diet;
  avoid: readonly Avoid[];
  practices?: readonly Practice[];
  /** Foods they told the coach to leave out. */
  leaveOut?: readonly string[];
  /** Pregnant: cold deli meat stays off the shelf. */
  expecting?: boolean;
}

/** Which practices rule out which kinds of food. */
const RULED_OUT: Record<Practice, readonly Kind[]> = {
  kosher: ['pork', 'shellfish'],
  halal: ['pork'],
  keto: ['legume', 'grain'],
  low_carb: ['grain'],
  paleo: ['legume', 'grain', 'gluten', 'dairy', 'soy', 'nut', 'powder'],
  mediterranean: [],
  no_pork: ['pork'],
  no_beef: ['beef'],
  no_red_meat: ['pork', 'beef'],
};

function suits(food: Shelved, prefs: ShelfPrefs): boolean {
  if (!suitsDiet(food.diet, prefs.diet)) return false;
  if (prefs.expecting && food.key === 'deli_turkey') return false;
  if (food.contains.some((c) => prefs.avoid.includes(c))) return false;
  if ((prefs.practices ?? []).some((p) => RULED_OUT[p].includes(food.kind))) return false;
  const named = food.words.join(' ');
  return !(prefs.leaveOut ?? []).some((f) => mentionsFood(named, f));
}

function shelfItem(food: Shelved, prices: PriceOverrides): ShelfItem {
  const mine = prices[food.key] !== undefined;
  const packUsd = prices[food.key] ?? food.pack.usd;
  const per100 = (packUsd / food.pack.g) * 100;
  const per20g = cents((per100 / food.protein) * 20);
  return {
    key: food.key,
    group: food.group,
    packUsd,
    packG: food.pack.g,
    mine,
    per20g,
    gramsPerDollar: Math.round(food.protein / per100),
    tier: valueTier(per20g, 'food'),
  };
}

/** The shelf foods that suit them, the cheapest protein first. */
export function proteinShelf(prefs: ShelfPrefs, prices: PriceOverrides = {}): ShelfItem[] {
  return SHELF.filter((f) => suits(f, prefs))
    .map((f) => shelfItem(f, prices))
    .sort((a, b) => a.per20g - b.per20g || SHELF_KEYS.indexOf(a.key) - SHELF_KEYS.indexOf(b.key));
}

/** One shelf food's numbers, whatever their diet. */
export function shelfFood(key: ShelfKey, prices: PriceOverrides = {}): ShelfItem {
  const food = SHELF_BY_KEY.get(key) as Shelved;
  return shelfItem(food, prices);
}

/**
 * The shelf food a shopping list line or Cart Run item names, if any ("cooked
 * lentils" is the lentils). Null for anything that isn't a protein food.
 */
export function shelfFoodFor(text: string, prices: PriceOverrides = {}): ShelfItem | null {
  const food = matchFood(parseIngredient(text).food) ?? matchFood(text);
  if (!food) return null;
  const key = food.from?.key ?? (isShelfKey(food.key) ? food.key : null);
  return key ? shelfFood(key, prices) : null;
}

/** What a few dollars buys in grams of protein, rounded to 5 g. */
export function proteinForDollars(item: Pick<ShelfItem, 'gramsPerDollar'>, dollars: number): number {
  return Math.round((item.gramsPerDollar * dollars) / 5) * 5;
}
