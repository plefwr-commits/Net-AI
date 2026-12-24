// Stage 36: Eating out. Where someone is eating (a place they type, a kind of
// food they tap, or a photo of the menu) turned into the orders there with the
// most protein, each with power-ups that add more. Ordered by protein, never by
// how little a dish has: nothing here rewards eating less.
//
// The built-in guide covers the 20 most common kinds of places, so a pick is
// instant, works offline and needs no AI. Claude reads named places and menu
// photos (the eating-out Edge Function); this guide is its fallback. Numbers
// are estimates for typical US restaurant portions.

import { contentLanguage, english, speaking } from './contentLanguage.ts';
import { CUISINE_WORDS_ES, EATING_OUT_ES } from './es/eatingOut.ts';
import { type Kitchen, lovedFirst } from './kitchens.ts';
import { type Avoid, type Diet, type Practice, suitsDiet, suitsPractices } from './personal.ts';

export const CUISINES = [
  'mexican',
  'burgers',
  'pizza',
  'japanese',
  'chinese',
  'indian',
  'thai',
  'korean',
  'vietnamese',
  'caribbean',
  'latin',
  'italian',
  'steakhouse',
  'breakfast',
  'mediterranean',
  'sandwiches',
  'chicken',
  'coffee',
  'bowls',
  'bbq',
] as const;
export type CuisineKey = (typeof CUISINES)[number];

/** Stage 53: the kitchens of the world each kind of place cooks from (loved ones come first). */
export const CUISINE_KITCHENS: Record<CuisineKey, readonly Kitchen[]> = {
  mexican: ['mexican'],
  burgers: ['american'],
  pizza: ['italian', 'american'],
  japanese: ['japanese'],
  chinese: ['chinese'],
  indian: ['indian'],
  thai: ['southeast_asian'],
  korean: ['korean'],
  vietnamese: ['southeast_asian'],
  caribbean: ['caribbean'],
  latin: ['latin'],
  italian: ['italian'],
  steakhouse: ['american', 'latin'],
  breakfast: ['american'],
  mediterranean: ['mediterranean', 'middle_eastern'],
  sandwiches: ['american'],
  chicken: ['american'],
  coffee: [],
  bowls: [],
  bbq: ['american'],
};

/** The kinds of places, the ones from a loved kitchen first. */
export function cuisinesInOrder(loved: readonly Kitchen[]): CuisineKey[] {
  return lovedFirst(CUISINES, (c) => CUISINE_KITCHENS[c], loved);
}

export interface PowerUp {
  key: string;
  /** On the chip: "Double chicken". */
  name: string;
  /** In the logged meal's name: "with double chicken". */
  adds: string;
  proteinG: number;
  calories: number;
}

export interface OutPick {
  key: string;
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
  /** One short line on why it's a strong order. */
  why: string;
  powerUps: PowerUp[];
}

interface GuidePowerUp extends PowerUp {
  diet: Diet;
  contains: readonly Avoid[];
  /** What's in it, for kosher, halal, keto and the rest. */
  has: readonly string[];
}

interface GuidePick extends Omit<OutPick, 'powerUps'> {
  diet: Diet;
  contains: readonly Avoid[];
  has: readonly string[];
  powerUps: readonly GuidePowerUp[];
}

interface Guide {
  key: CuisineKey;
  /** Chains and words that mean this kind of place. */
  words: RegExp;
  picks: readonly GuidePick[];
}

const up = (key: string, name: string, adds: string, proteinG: number, calories: number, diet: Diet, contains: readonly Avoid[], has: readonly string[]): GuidePowerUp => ({
  key,
  name,
  adds,
  proteinG,
  calories,
  diet,
  contains,
  has,
});

// Power-ups used by more than one kind of place.
const EXTRA_CHICKEN = up('extra-chicken', 'Extra chicken', 'extra chicken', 25, 140, 'any', [], ['chicken']);
const ADD_CHEESE = up('cheese', 'Add cheese', 'cheese', 6, 100, 'vegetarian', ['dairy'], ['cheese']);
const ADD_EGG = up('egg', 'Add an egg', 'an egg', 6, 80, 'vegetarian', ['eggs'], ['egg']);
const ADD_SHRIMP = up('shrimp', 'Add shrimp', 'shrimp', 18, 100, 'pescatarian', ['shellfish'], ['shrimp']);
const EDAMAME = up('edamame', 'Side of edamame', 'edamame', 11, 120, 'vegan', ['soy'], ['edamame']);

/** Stage 53: what shows in the app's language (the rest stays as written). */
const GUIDE_TEXT: ReadonlySet<string> = new Set(['name', 'portion', 'why', 'adds']);

const WRITTEN: readonly Guide[] = [
  {
    key: 'mexican',
    words: /\b(mexican|tacos?|burritos?|taqueria|chipotle|qdoba|moe'?s|taco bell|cantina|el pollo loco|del taco|tex.?mex|fajitas?|enchiladas?|quesadillas?)\b/,
    picks: [
      {
        key: 'chicken-burrito-bowl',
        name: 'Chicken burrito bowl',
        portion: '1 bowl',
        calories: 620,
        proteinG: 46,
        why: 'Chicken and black beans stack up fast',
        diet: 'any',
        contains: [],
        has: ['chicken', 'rice', 'beans'],
        powerUps: [up('double-chicken', 'Double chicken', 'double chicken', 32, 180, 'any', [], ['chicken']), ADD_CHEESE],
      },
      {
        key: 'chicken-fajitas',
        name: 'Chicken fajitas',
        portion: '1 plate',
        calories: 820,
        proteinG: 52,
        why: 'A whole skillet of grilled chicken',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken', 'tortilla'],
        powerUps: [up('beans', 'Side of black beans', 'black beans', 8, 130, 'vegan', [], ['beans']), ADD_CHEESE],
      },
      {
        key: 'steak-tacos',
        name: 'Steak tacos',
        portion: '3 tacos',
        calories: 570,
        proteinG: 36,
        why: 'Grilled steak in every bite',
        diet: 'any',
        contains: [],
        has: ['steak', 'tortilla'],
        powerUps: [up('extra-steak', 'Extra steak', 'extra steak', 21, 150, 'any', [], ['steak']), up('beans', 'Side of black beans', 'black beans', 8, 130, 'vegan', [], ['beans'])],
      },
      {
        key: 'bean-cheese-burrito',
        name: 'Bean and cheese burrito',
        portion: '1 burrito',
        calories: 880,
        proteinG: 32,
        why: 'Beans and cheese team up for protein',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        has: ['beans', 'cheese', 'tortilla', 'rice'],
        powerUps: [up('extra-beans', 'Extra black beans', 'extra black beans', 8, 130, 'vegan', [], ['beans'])],
      },
      {
        key: 'sofritas-bowl',
        name: 'Sofritas tofu bowl',
        portion: '1 bowl',
        calories: 560,
        proteinG: 26,
        why: 'Tofu plus beans, all plants',
        diet: 'vegan',
        contains: ['soy'],
        has: ['tofu', 'rice', 'beans'],
        powerUps: [up('double-sofritas', 'Double sofritas', 'double sofritas', 8, 150, 'vegan', ['soy'], ['tofu']), up('extra-beans', 'Extra black beans', 'extra black beans', 8, 130, 'vegan', [], ['beans'])],
      },
    ],
  },
  {
    key: 'burgers',
    words: /\b(burgers?|mcdonald'?s|burger king|wendy'?s|five guys|shake shack|in.?n.?out|smashburger|whataburger|culver'?s|carl'?s jr|hardee'?s|fatburger|red robin|sonic|jack in the box)\b/,
    picks: [
      {
        key: 'double-cheeseburger',
        name: 'Double cheeseburger',
        portion: '1 burger',
        calories: 740,
        proteinG: 44,
        why: 'Two patties, double the protein',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['beef', 'cheese', 'bun'],
        powerUps: [up('patty', 'Add a patty', 'an extra patty', 20, 240, 'any', [], ['beef']), up('bacon', 'Add bacon', 'bacon', 6, 90, 'any', [], ['bacon'])],
      },
      {
        key: 'lettuce-wrap-burger',
        name: 'Double burger, lettuce wrapped',
        portion: '1 burger',
        calories: 560,
        proteinG: 40,
        why: 'All burger, wrapped in crisp lettuce',
        diet: 'any',
        contains: ['dairy'],
        has: ['beef', 'cheese'],
        powerUps: [up('patty', 'Add a patty', 'an extra patty', 20, 240, 'any', [], ['beef']), up('bacon', 'Add bacon', 'bacon', 6, 90, 'any', [], ['bacon'])],
      },
      {
        key: 'grilled-chicken-sandwich',
        name: 'Grilled chicken sandwich',
        portion: '1 sandwich',
        calories: 480,
        proteinG: 38,
        why: 'Grilled chicken breast on a bun',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken', 'bun'],
        powerUps: [ADD_CHEESE],
      },
      {
        key: 'nuggets',
        name: 'Chicken nuggets',
        portion: '10 pieces',
        calories: 440,
        proteinG: 24,
        why: 'Quick protein in a box',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken'],
        powerUps: [up('more-nuggets', 'Make it 20', '10 more nuggets', 24, 440, 'any', ['gluten'], ['chicken'])],
      },
      {
        key: 'veggie-burger',
        name: 'Black bean burger',
        portion: '1 burger',
        calories: 560,
        proteinG: 22,
        why: 'A hearty bean patty',
        diet: 'vegetarian',
        contains: ['gluten'],
        has: ['beans', 'bun'],
        powerUps: [ADD_CHEESE, ADD_EGG],
      },
    ],
  },
  {
    key: 'pizza',
    words: /\b(pizzas?|pizzeria|domino'?s|pizza hut|papa john'?s|little caesars?|mod pizza|blaze pizza|papa murphy'?s|marco'?s|calzones?)\b/,
    picks: [
      {
        key: 'wings',
        name: 'Chicken wings',
        portion: '8 wings',
        calories: 640,
        proteinG: 56,
        why: 'The protein hiding on a pizza menu',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('more-wings', 'Add 4 wings', '4 more wings', 28, 320, 'any', [], ['chicken'])],
      },
      {
        key: 'chicken-pizza',
        name: 'Grilled chicken pizza',
        portion: '3 slices',
        calories: 660,
        proteinG: 36,
        why: 'Chicken on top lifts every slice',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['chicken', 'cheese', 'crust'],
        powerUps: [up('extra-chicken-pizza', 'Extra chicken', 'extra chicken', 14, 80, 'any', [], ['chicken']), up('side-wings', 'Side of 4 wings', '4 wings', 28, 320, 'any', [], ['chicken'])],
      },
      {
        key: 'meat-pizza',
        name: 'Meat lovers pizza',
        portion: '2 slices',
        calories: 760,
        proteinG: 34,
        why: 'Pepperoni, sausage and beef',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['pepperoni', 'sausage', 'beef', 'cheese', 'crust'],
        powerUps: [up('side-wings', 'Side of 4 wings', '4 wings', 28, 320, 'any', [], ['chicken'])],
      },
      {
        key: 'chicken-caesar',
        name: 'Chicken Caesar salad',
        portion: '1 salad',
        calories: 520,
        proteinG: 40,
        why: 'Grilled chicken, parmesan and crunch',
        diet: 'any',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['chicken', 'cheese', 'croutons'],
        powerUps: [up('extra-chicken-pizza', 'Extra chicken', 'extra chicken', 14, 80, 'any', [], ['chicken'])],
      },
      {
        key: 'cheese-pizza',
        name: 'Cheese pizza',
        portion: '3 slices',
        calories: 750,
        proteinG: 30,
        why: 'Three slices of melty mozzarella',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        has: ['cheese', 'crust'],
        powerUps: [up('extra-cheese', 'Extra cheese', 'extra cheese', 8, 120, 'vegetarian', ['dairy'], ['cheese'])],
      },
    ],
  },
  {
    key: 'japanese',
    words: /\b(sushi|ramen|japanese|hibachi|teriyaki|benihana|izakaya|sashimi|udon|katsu|bento)\b/,
    picks: [
      {
        key: 'hibachi-steak-shrimp',
        name: 'Hibachi steak and shrimp',
        portion: '1 plate',
        calories: 900,
        proteinG: 62,
        why: 'Two proteins off the grill',
        diet: 'any',
        contains: ['shellfish', 'soy', 'eggs'],
        has: ['steak', 'shrimp', 'rice'],
        powerUps: [EDAMAME],
      },
      {
        key: 'salmon-sashimi',
        name: 'Salmon sashimi',
        portion: '8 pieces',
        calories: 330,
        proteinG: 46,
        why: 'Pure salmon, nothing in the way',
        diet: 'pescatarian',
        contains: ['fish'],
        has: ['salmon'],
        powerUps: [EDAMAME, up('nigiri', 'Add 2 tuna nigiri', '2 tuna nigiri', 12, 120, 'pescatarian', ['fish'], ['tuna', 'rice'])],
      },
      {
        key: 'chicken-teriyaki',
        name: 'Chicken teriyaki plate',
        portion: '1 plate',
        calories: 750,
        proteinG: 45,
        why: 'A big glazed serving of chicken',
        diet: 'any',
        contains: ['soy', 'gluten'],
        has: ['chicken', 'rice'],
        powerUps: [EDAMAME],
      },
      {
        key: 'tuna-roll-edamame',
        name: 'Spicy tuna roll and edamame',
        portion: '1 roll and 1 bowl',
        calories: 520,
        proteinG: 34,
        why: 'Fish plus soybeans, a classic pair',
        diet: 'pescatarian',
        contains: ['fish', 'soy', 'eggs'],
        has: ['tuna', 'rice', 'edamame'],
        powerUps: [up('nigiri', 'Add 2 tuna nigiri', '2 tuna nigiri', 12, 120, 'pescatarian', ['fish'], ['tuna', 'rice'])],
      },
      {
        key: 'tofu-teriyaki',
        name: 'Tofu teriyaki bowl',
        portion: '1 bowl',
        calories: 620,
        proteinG: 28,
        why: 'Crispy tofu with a sweet glaze',
        diet: 'vegan',
        contains: ['soy', 'gluten'],
        has: ['tofu', 'rice'],
        powerUps: [EDAMAME],
      },
    ],
  },
  {
    key: 'chinese',
    words: /\b(chinese|panda express|p\.?\s?f\.?\s?chang'?s|dim sum|szechuan|sichuan|hunan|wok|dumplings?|lo mein|fried rice|cantonese)\b/,
    picks: [
      {
        key: 'steamed-chicken-veg',
        name: 'Steamed chicken and vegetables',
        portion: '1 plate',
        calories: 450,
        proteinG: 42,
        why: 'A whole plate built around chicken',
        diet: 'any',
        contains: ['soy'],
        has: ['chicken'],
        powerUps: [up('steamed-rice', 'Add steamed rice', 'steamed rice', 4, 200, 'vegan', [], ['rice']), up('dumplings', 'Add 4 chicken dumplings', '4 chicken dumplings', 12, 200, 'any', ['gluten'], ['chicken'])],
      },
      {
        key: 'kung-pao-chicken',
        name: 'Kung pao chicken with rice',
        portion: '1 plate',
        calories: 880,
        proteinG: 45,
        why: 'Chicken and peanuts, both protein',
        diet: 'any',
        contains: ['nuts', 'soy', 'gluten'],
        has: ['chicken', 'peanut', 'rice'],
        powerUps: [up('double-entree', 'Double the chicken', 'double chicken', 25, 250, 'any', ['soy'], ['chicken'])],
      },
      {
        key: 'beef-broccoli',
        name: 'Beef and broccoli with rice',
        portion: '1 plate',
        calories: 700,
        proteinG: 38,
        why: 'Tender beef with plenty of greens',
        diet: 'any',
        contains: ['soy', 'gluten'],
        has: ['beef', 'rice'],
        powerUps: [up('double-beef', 'Double the beef', 'double beef', 22, 230, 'any', ['soy'], ['beef']), up('dumplings', 'Add 4 chicken dumplings', '4 chicken dumplings', 12, 200, 'any', ['gluten'], ['chicken'])],
      },
      {
        key: 'shrimp-garlic',
        name: 'Garlic shrimp with vegetables',
        portion: '1 plate',
        calories: 480,
        proteinG: 32,
        why: 'Shrimp is almost all protein',
        diet: 'pescatarian',
        contains: ['shellfish', 'soy'],
        has: ['shrimp'],
        powerUps: [up('egg-drop', 'Cup of egg drop soup', 'egg drop soup', 4, 70, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'kung-pao-tofu',
        name: 'Kung pao tofu with rice',
        portion: '1 plate',
        calories: 760,
        proteinG: 24,
        why: 'Tofu and peanuts with a kick',
        diet: 'vegan',
        contains: ['nuts', 'soy', 'gluten'],
        has: ['tofu', 'peanut', 'rice'],
        powerUps: [EDAMAME],
      },
    ],
  },
  {
    key: 'indian',
    words: /\b(indian|curry|curries|tandoor|tandoori|tikka|masala|biryani|naan|dosa|punjabi|kebab house)\b/,
    picks: [
      {
        key: 'tandoori-chicken',
        name: 'Tandoori chicken',
        portion: 'Half chicken',
        calories: 480,
        proteinG: 56,
        why: 'Half a chicken from the clay oven',
        diet: 'any',
        contains: ['dairy'],
        has: ['chicken', 'yogurt'],
        powerUps: [up('raita', 'Side of raita', 'raita', 5, 80, 'vegetarian', ['dairy'], ['yogurt']), up('dal', 'Side of dal', 'dal', 9, 180, 'vegan', [], ['lentils'])],
      },
      {
        key: 'tikka-masala',
        name: 'Chicken tikka masala with rice',
        portion: '1 plate',
        calories: 950,
        proteinG: 46,
        why: 'Chunky chicken in a rich sauce',
        diet: 'any',
        contains: ['dairy'],
        has: ['chicken', 'cream', 'rice'],
        powerUps: [up('tandoori-pieces', 'Add 2 tandoori pieces', '2 tandoori chicken pieces', 24, 180, 'any', ['dairy'], ['chicken']), up('raita', 'Side of raita', 'raita', 5, 80, 'vegetarian', ['dairy'], ['yogurt'])],
      },
      {
        key: 'seekh-kebab',
        name: 'Lamb seekh kebabs',
        portion: '1 plate',
        calories: 600,
        proteinG: 40,
        why: 'Spiced lamb straight off the skewer',
        diet: 'any',
        contains: [],
        has: ['lamb'],
        powerUps: [up('dal', 'Side of dal', 'dal', 9, 180, 'vegan', [], ['lentils'])],
      },
      {
        key: 'palak-paneer',
        name: 'Palak paneer with naan',
        portion: '1 plate',
        calories: 980,
        proteinG: 34,
        why: 'Paneer is cheese with real protein',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten'],
        has: ['paneer', 'cream', 'naan'],
        powerUps: [up('dal', 'Side of dal', 'dal', 9, 180, 'vegan', [], ['lentils']), up('raita', 'Side of raita', 'raita', 5, 80, 'vegetarian', ['dairy'], ['yogurt'])],
      },
      {
        key: 'chana-masala',
        name: 'Chana masala with rice',
        portion: '1 plate',
        calories: 700,
        proteinG: 22,
        why: 'A bowl full of chickpeas',
        diet: 'vegan',
        contains: [],
        has: ['chickpeas', 'rice'],
        powerUps: [up('dal', 'Side of dal', 'dal', 9, 180, 'vegan', [], ['lentils'])],
      },
    ],
  },
  {
    key: 'thai',
    words: /\b(thai|pad thai|pad see ew|green curry|red curry|basil chicken|tom yum|larb|satay)\b/,
    picks: [
      {
        key: 'basil-chicken',
        name: 'Thai basil chicken with rice',
        portion: '1 plate',
        calories: 650,
        proteinG: 40,
        why: 'Minced chicken, big basil flavor',
        diet: 'any',
        contains: ['soy', 'fish'],
        has: ['chicken', 'rice'],
        powerUps: [up('fried-egg', 'Add a fried egg', 'a fried egg', 6, 90, 'vegetarian', ['eggs'], ['egg']), up('extra-chicken-thai', 'Extra chicken', 'extra chicken', 20, 120, 'any', [], ['chicken'])],
      },
      {
        key: 'chicken-satay',
        name: 'Chicken satay',
        portion: '6 skewers',
        calories: 520,
        proteinG: 42,
        why: 'Grilled skewers with peanut sauce',
        diet: 'any',
        contains: ['nuts', 'soy'],
        has: ['chicken', 'peanut'],
        powerUps: [up('more-satay', 'Add 2 skewers', '2 more skewers', 14, 170, 'any', ['nuts'], ['chicken', 'peanut'])],
      },
      {
        key: 'larb-gai',
        name: 'Larb gai chicken salad',
        portion: '1 plate',
        calories: 380,
        proteinG: 36,
        why: 'Zesty chicken with lime and herbs',
        diet: 'any',
        contains: ['fish'],
        has: ['chicken'],
        powerUps: [up('sticky-rice', 'Add sticky rice', 'sticky rice', 4, 230, 'vegan', [], ['rice']), up('extra-chicken-thai', 'Extra chicken', 'extra chicken', 20, 120, 'any', [], ['chicken'])],
      },
      {
        key: 'shrimp-pad-thai',
        name: 'Shrimp pad thai',
        portion: '1 plate',
        calories: 980,
        proteinG: 38,
        why: 'Shrimp, egg and peanuts in one plate',
        diet: 'pescatarian',
        contains: ['shellfish', 'nuts', 'eggs', 'fish', 'soy'],
        has: ['shrimp', 'egg', 'noodles', 'peanut'],
        powerUps: [up('extra-shrimp', 'Extra shrimp', 'extra shrimp', 14, 80, 'pescatarian', ['shellfish'], ['shrimp'])],
      },
      {
        key: 'tofu-green-curry',
        name: 'Tofu green curry with rice',
        portion: '1 plate',
        calories: 820,
        proteinG: 22,
        why: 'Creamy coconut curry with tofu',
        diet: 'vegan',
        contains: ['soy'],
        has: ['tofu', 'rice'],
        powerUps: [up('extra-tofu', 'Extra tofu', 'extra tofu', 10, 110, 'vegan', ['soy'], ['tofu'])],
      },
    ],
  },
  // ---- Stage 53: more of the world's kitchens
  {
    key: 'korean',
    words: /\b(korean|k-?bbq|bibimbap|bulgogi|galbi|kalbi|kimchi|japchae|tteokbokki|sundubu|bonchon|gen korean bbq)\b/,
    picks: [
      {
        key: 'korean-fried-chicken',
        name: 'Korean fried chicken',
        portion: '6 pieces',
        calories: 900,
        proteinG: 48,
        why: 'Shatter-crisp and sticky-glazed',
        diet: 'any',
        contains: ['gluten', 'soy'],
        has: ['chicken'],
        powerUps: [up('more-kfc', 'Add 2 pieces', '2 more pieces', 16, 300, 'any', ['gluten', 'soy'], ['chicken'])],
      },
      {
        key: 'galbi',
        name: 'Korean BBQ short ribs (galbi)',
        portion: '1 plate',
        calories: 820,
        proteinG: 46,
        why: 'Grilled at the table, made for sharing',
        diet: 'any',
        contains: ['soy'],
        has: ['beef'],
        powerUps: [up('steamed-egg', 'Add steamed egg', 'steamed egg', 12, 150, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'bulgogi-rice',
        name: 'Beef bulgogi with rice',
        portion: '1 plate',
        calories: 720,
        proteinG: 42,
        why: 'Sweet, savory beef, seared fast',
        diet: 'any',
        contains: ['soy'],
        has: ['beef', 'rice'],
        powerUps: [up('extra-bulgogi', 'Extra bulgogi', 'extra bulgogi', 20, 200, 'any', ['soy'], ['beef']), ADD_EGG],
      },
      {
        key: 'chicken-bibimbap',
        name: 'Chicken bibimbap',
        portion: '1 bowl',
        calories: 680,
        proteinG: 40,
        why: 'Rice, veggies, chicken and an egg on top',
        diet: 'any',
        contains: ['eggs', 'soy'],
        has: ['chicken', 'rice', 'egg'],
        powerUps: [EXTRA_CHICKEN],
      },
      {
        key: 'veggie-sundubu',
        name: 'Vegetable soft tofu stew',
        portion: '1 bowl',
        calories: 420,
        proteinG: 26,
        why: 'Spicy, silky tofu in a bubbling pot',
        diet: 'vegan',
        contains: ['soy'],
        has: ['tofu'],
        powerUps: [up('extra-tofu', 'Extra tofu', 'extra tofu', 10, 110, 'vegan', ['soy'], ['tofu']), ADD_EGG],
      },
    ],
  },
  {
    key: 'vietnamese',
    words: /\b(vietnamese|pho|banh mi|bánh mì|vermicelli bowls?|bun bo|bun cha|spring rolls?|lemongrass)\b/,
    picks: [
      {
        key: 'chicken-pho',
        name: 'Chicken pho',
        portion: '1 large bowl',
        calories: 520,
        proteinG: 38,
        why: 'Clean, cozy and packed with chicken',
        diet: 'any',
        contains: ['fish'],
        has: ['chicken', 'noodles'],
        powerUps: [up('extra-chicken-thai', 'Extra chicken', 'extra chicken', 20, 120, 'any', [], ['chicken'])],
      },
      {
        key: 'beef-pho',
        name: 'Rare beef pho',
        portion: '1 large bowl',
        calories: 560,
        proteinG: 36,
        why: 'Slow broth, rice noodles, thin-sliced beef',
        diet: 'any',
        contains: ['fish'],
        has: ['beef', 'noodles'],
        powerUps: [up('extra-beef-pho', 'Extra beef', 'extra beef', 16, 120, 'any', [], ['beef']), up('pho-meatballs', 'Add beef meatballs', 'beef meatballs', 12, 160, 'any', [], ['beef'])],
      },
      {
        key: 'chicken-banh-mi',
        name: 'Lemongrass chicken banh mi',
        portion: '1 sandwich',
        calories: 600,
        proteinG: 36,
        why: 'Crackly bread, chicken and pickled crunch',
        diet: 'any',
        contains: ['gluten', 'eggs'],
        has: ['chicken', 'bread'],
        powerUps: [up('fried-egg', 'Add a fried egg', 'a fried egg', 6, 90, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'pork-vermicelli',
        name: 'Grilled pork vermicelli bowl',
        portion: '1 bowl',
        calories: 640,
        proteinG: 34,
        why: 'Charred lemongrass pork over cool noodles',
        diet: 'any',
        contains: ['fish', 'nuts'],
        has: ['pork', 'noodles', 'peanut'],
        powerUps: [ADD_SHRIMP],
      },
      {
        key: 'tofu-vermicelli',
        name: 'Lemongrass tofu vermicelli bowl',
        portion: '1 bowl',
        calories: 560,
        proteinG: 24,
        why: 'Crispy tofu, fresh herbs and rice noodles',
        diet: 'vegan',
        contains: ['soy', 'nuts'],
        has: ['tofu', 'noodles', 'peanut'],
        powerUps: [up('extra-tofu', 'Extra tofu', 'extra tofu', 10, 110, 'vegan', ['soy'], ['tofu'])],
      },
    ],
  },
  {
    key: 'caribbean',
    words: /\b(caribbean|jamaican|jerk|cuban|puerto rican|dominican|haitian|trinidadian|golden krust|ropa vieja|mofongo|roti shop|oxtail)\b/,
    picks: [
      {
        key: 'jerk-chicken-plate',
        name: 'Jerk chicken with rice and peas',
        portion: '1 plate',
        calories: 820,
        proteinG: 52,
        why: 'Smoky, spicy chicken with a real kick',
        diet: 'any',
        contains: [],
        has: ['chicken', 'rice', 'beans'],
        powerUps: [up('extra-jerk', 'Extra jerk chicken', 'extra jerk chicken', 22, 160, 'any', [], ['chicken'])],
      },
      {
        key: 'ropa-vieja',
        name: 'Ropa vieja with black beans and rice',
        portion: '1 plate',
        calories: 780,
        proteinG: 46,
        why: 'Slow-braised shredded beef in tomato sauce',
        diet: 'any',
        contains: [],
        has: ['beef', 'rice', 'beans'],
        powerUps: [up('fried-egg', 'Add a fried egg', 'a fried egg', 6, 90, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'cuban-sandwich',
        name: 'Cuban sandwich',
        portion: '1 sandwich',
        calories: 720,
        proteinG: 44,
        why: 'Roast pork, ham and Swiss, pressed hot',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['pork', 'ham', 'cheese', 'bread'],
        powerUps: [up('beans', 'Side of black beans', 'black beans', 8, 130, 'vegan', [], ['beans'])],
      },
      {
        key: 'chicken-curry-roti',
        name: 'Chicken curry roti',
        portion: '1 roti',
        calories: 760,
        proteinG: 40,
        why: 'Curried chicken wrapped in soft roti',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken', 'bread'],
        powerUps: [EXTRA_CHICKEN],
      },
      {
        key: 'beans-rice-plantains',
        name: 'Red beans and rice with plantains',
        portion: '1 plate',
        calories: 640,
        proteinG: 20,
        why: 'Creamy beans, rice and sweet plantains',
        diet: 'vegan',
        contains: [],
        has: ['beans', 'rice', 'plantain'],
        powerUps: [up('extra-red-beans', 'Extra beans', 'extra beans', 7, 110, 'vegan', [], ['beans'])],
      },
    ],
  },
  {
    key: 'latin',
    words: /\b(latin|latino|peruvian|pollo a la brasa|colombian|salvadoran|pupusas?|pupuseria|venezuelan|arepas?|arepera|ecuadorian|guatemalan|honduran|baleadas?|lomo saltado|empanadas?)\b/,
    picks: [
      {
        key: 'peruvian-chicken',
        name: 'Peruvian rotisserie chicken',
        portion: 'Half chicken',
        calories: 700,
        proteinG: 70,
        why: 'Charcoal-roasted, with green sauce',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('beans', 'Side of black beans', 'black beans', 8, 130, 'vegan', [], ['beans'])],
      },
      {
        key: 'lomo-saltado',
        name: 'Lomo saltado',
        portion: '1 plate',
        calories: 850,
        proteinG: 44,
        why: 'Wok-seared steak with peppers and fries',
        diet: 'any',
        contains: ['soy'],
        has: ['beef', 'rice', 'potato'],
        powerUps: [up('fried-egg', 'Add a fried egg', 'a fried egg', 6, 90, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'reina-pepiada',
        name: 'Shredded chicken arepa',
        portion: '1 arepa',
        calories: 520,
        proteinG: 32,
        why: 'Crisp corn pocket, creamy chicken filling',
        diet: 'any',
        contains: ['eggs'],
        has: ['chicken', 'corn', 'avocado'],
        powerUps: [ADD_CHEESE],
      },
      {
        key: 'pupusas',
        name: 'Bean and cheese pupusas',
        portion: '3 pupusas',
        calories: 720,
        proteinG: 30,
        why: 'Stuffed corn cakes, hot off the griddle',
        diet: 'vegetarian',
        contains: ['dairy'],
        has: ['beans', 'cheese', 'corn'],
        powerUps: [up('chicken-pupusa', 'Add a chicken pupusa', 'a chicken pupusa', 10, 230, 'any', ['dairy'], ['chicken', 'cheese'])],
      },
      {
        key: 'black-bean-arepa',
        name: 'Black bean and avocado arepa',
        portion: '1 arepa',
        calories: 480,
        proteinG: 16,
        why: 'Crisp corn, black beans and avocado',
        diet: 'vegan',
        contains: [],
        has: ['beans', 'corn', 'avocado'],
        powerUps: [up('extra-beans', 'Extra black beans', 'extra black beans', 8, 130, 'vegan', [], ['beans'])],
      },
    ],
  },
  {
    key: 'italian',
    words: /\b(italian|olive garden|carrabba'?s|maggiano'?s|pasta|trattoria|osteria|ristorante|spaghetti|lasagna|buca di beppo)\b/,
    picks: [
      {
        key: 'chicken-parm',
        name: 'Chicken parmesan with spaghetti',
        portion: '1 plate',
        calories: 1050,
        proteinG: 62,
        why: 'A big cutlet plus cheese plus pasta',
        diet: 'any',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['chicken', 'cheese', 'pasta'],
        powerUps: [up('meatballs', 'Add 2 meatballs', '2 meatballs', 14, 220, 'any', ['dairy', 'gluten', 'eggs'], ['beef', 'pork'])],
      },
      {
        key: 'chicken-piccata',
        name: 'Chicken piccata with vegetables',
        portion: '1 plate',
        calories: 600,
        proteinG: 48,
        why: 'Two chicken breasts in lemon caper sauce',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['chicken', 'butter'],
        powerUps: [ADD_SHRIMP],
      },
      {
        key: 'grilled-salmon-italian',
        name: 'Grilled salmon with vegetables',
        portion: '1 plate',
        calories: 580,
        proteinG: 45,
        why: 'A thick fillet of salmon',
        diet: 'pescatarian',
        contains: ['fish'],
        has: ['salmon'],
        powerUps: [ADD_SHRIMP],
      },
      {
        key: 'spaghetti-meatballs',
        name: 'Spaghetti and meatballs',
        portion: '1 plate',
        calories: 1100,
        proteinG: 50,
        why: 'Meatballs bring the protein',
        diet: 'any',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['beef', 'pork', 'pasta', 'cheese'],
        powerUps: [up('add-chicken-pasta', 'Add grilled chicken', 'grilled chicken', 30, 150, 'any', [], ['chicken'])],
      },
      {
        key: 'eggplant-parm',
        name: 'Eggplant parmesan',
        portion: '1 plate',
        calories: 850,
        proteinG: 28,
        why: 'Layers of mozzarella and parmesan',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['eggplant', 'cheese', 'pasta'],
        powerUps: [up('ricotta', 'Side of ricotta', 'ricotta', 7, 110, 'vegetarian', ['dairy'], ['ricotta'])],
      },
    ],
  },
  {
    key: 'steakhouse',
    words: /\b(steak ?house|steaks?|outback|texas roadhouse|longhorn|ruth'?s chris|morton'?s|capital grille|chop ?house|saltgrass|logan'?s roadhouse)\b/,
    picks: [
      {
        key: 'steak-shrimp',
        name: 'Steak and shrimp combo',
        portion: '1 plate',
        calories: 750,
        proteinG: 75,
        why: 'Surf and turf, the top protein order',
        diet: 'any',
        contains: ['shellfish', 'dairy'],
        has: ['steak', 'shrimp', 'butter'],
        powerUps: [up('chili', 'Cup of chili', 'a cup of chili', 15, 250, 'any', [], ['beef', 'beans'])],
      },
      {
        key: 'ribeye',
        name: 'Ribeye steak, 12 oz',
        portion: '12 oz',
        calories: 900,
        proteinG: 72,
        why: 'Twelve ounces of steak',
        diet: 'any',
        contains: [],
        has: ['steak'],
        powerUps: [ADD_SHRIMP],
      },
      {
        key: 'sirloin',
        name: 'Sirloin steak, 8 oz',
        portion: '8 oz',
        calories: 540,
        proteinG: 62,
        why: 'Lean steak, lots of protein',
        diet: 'any',
        contains: [],
        has: ['steak'],
        powerUps: [up('upsize', 'Make it 10 oz', '10 oz instead of 8', 16, 130, 'any', [], ['steak']), ADD_SHRIMP],
      },
      {
        key: 'grilled-chicken-steakhouse',
        name: 'Grilled chicken with two sides',
        portion: '1 plate',
        calories: 600,
        proteinG: 54,
        why: 'Two grilled breasts',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('chili', 'Cup of chili', 'a cup of chili', 15, 250, 'any', [], ['beef', 'beans'])],
      },
      {
        key: 'grilled-salmon-steakhouse',
        name: 'Grilled salmon with two sides',
        portion: '1 plate',
        calories: 620,
        proteinG: 46,
        why: 'A big fillet off the grill',
        diet: 'pescatarian',
        contains: ['fish'],
        has: ['salmon'],
        powerUps: [ADD_SHRIMP],
      },
    ],
  },
  {
    key: 'breakfast',
    words: /\b(breakfast|brunch|diner|ihop|denny'?s|waffle house|first watch|cracker barrel|bob evans|pancake house|snooze|another broken egg|perkins)\b/,
    picks: [
      {
        key: 'steak-eggs',
        name: 'Steak and eggs',
        portion: '1 plate',
        calories: 760,
        proteinG: 58,
        why: 'Steak and three eggs to start strong',
        diet: 'any',
        contains: ['eggs'],
        has: ['steak', 'egg'],
        powerUps: [up('turkey-sausage', 'Side of turkey sausage', 'turkey sausage', 10, 110, 'any', [], ['turkey'])],
      },
      {
        key: 'denver-omelet',
        name: 'Denver omelet with toast',
        portion: '1 plate',
        calories: 640,
        proteinG: 42,
        why: 'Three eggs, ham and cheese',
        diet: 'any',
        contains: ['eggs', 'dairy', 'gluten'],
        has: ['egg', 'ham', 'cheese', 'toast'],
        powerUps: [up('turkey-sausage', 'Side of turkey sausage', 'turkey sausage', 10, 110, 'any', [], ['turkey']), up('bacon-side', 'Side of bacon', 'bacon', 9, 130, 'any', [], ['bacon'])],
      },
      {
        key: 'breakfast-burrito',
        name: 'Sausage breakfast burrito',
        portion: '1 burrito',
        calories: 800,
        proteinG: 36,
        why: 'Eggs, sausage and cheese wrapped up',
        diet: 'any',
        contains: ['eggs', 'dairy', 'gluten'],
        has: ['sausage', 'egg', 'cheese', 'tortilla'],
        powerUps: [up('two-eggs', 'Add 2 eggs', '2 extra eggs', 12, 140, 'vegetarian', ['eggs'], ['egg'])],
      },
      {
        key: 'veggie-omelet',
        name: 'Veggie omelet with toast',
        portion: '1 plate',
        calories: 520,
        proteinG: 28,
        why: 'Three eggs and cheese',
        diet: 'vegetarian',
        contains: ['eggs', 'dairy', 'gluten'],
        has: ['egg', 'cheese', 'toast'],
        powerUps: [up('two-eggs', 'Add 2 eggs', '2 extra eggs', 12, 140, 'vegetarian', ['eggs'], ['egg']), up('yogurt-side', 'Side of Greek yogurt', 'Greek yogurt', 15, 130, 'vegetarian', ['dairy'], ['yogurt'])],
      },
      {
        key: 'yogurt-parfait',
        name: 'Greek yogurt parfait',
        portion: '1 bowl',
        calories: 380,
        proteinG: 22,
        why: 'Thick Greek yogurt with granola',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten', 'nuts'],
        has: ['yogurt', 'granola'],
        powerUps: [up('two-eggs', 'Add 2 eggs', '2 eggs', 12, 140, 'vegetarian', ['eggs'], ['egg'])],
      },
    ],
  },
  {
    key: 'mediterranean',
    words: /\b(mediterranean|greek|gyros?|shawarma|falafel|kebabs?|kabobs?|cava|zoe'?s|halal guys|pita|hummus|lebanese|turkish|persian)\b/,
    picks: [
      {
        key: 'chicken-shawarma',
        name: 'Chicken shawarma plate',
        portion: '1 plate',
        calories: 700,
        proteinG: 50,
        why: 'Piles of spiced chicken over rice',
        diet: 'any',
        contains: [],
        has: ['chicken', 'rice'],
        powerUps: [up('extra-chicken-med', 'Extra chicken', 'extra chicken', 20, 120, 'any', [], ['chicken']), up('hummus', 'Side of hummus', 'hummus', 4, 160, 'vegan', [], ['hummus'])],
      },
      {
        key: 'souvlaki-salad',
        name: 'Chicken souvlaki with Greek salad',
        portion: '1 plate',
        calories: 520,
        proteinG: 46,
        why: 'Grilled skewers and feta',
        diet: 'any',
        contains: ['dairy'],
        has: ['chicken', 'feta'],
        powerUps: [up('extra-chicken-med', 'Extra chicken', 'extra chicken', 20, 120, 'any', [], ['chicken'])],
      },
      {
        key: 'gyro-platter',
        name: 'Gyro platter',
        portion: '1 plate',
        calories: 900,
        proteinG: 45,
        why: 'Gyro meat, pita and tzatziki',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['lamb', 'beef', 'pita', 'yogurt'],
        powerUps: [up('feta', 'Add feta', 'feta', 4, 80, 'vegetarian', ['dairy'], ['feta'])],
      },
      {
        key: 'kofta-plate',
        name: 'Lamb kofta plate',
        portion: '1 plate',
        calories: 680,
        proteinG: 38,
        why: 'Grilled spiced lamb',
        diet: 'any',
        contains: [],
        has: ['lamb', 'rice'],
        powerUps: [up('hummus', 'Side of hummus', 'hummus', 4, 160, 'vegan', [], ['hummus'])],
      },
      {
        key: 'falafel-bowl',
        name: 'Falafel bowl with hummus',
        portion: '1 bowl',
        calories: 750,
        proteinG: 24,
        why: 'Chickpeas two ways',
        diet: 'vegan',
        contains: [],
        has: ['chickpeas', 'hummus', 'rice'],
        powerUps: [up('lentil-soup', 'Cup of lentil soup', 'lentil soup', 9, 150, 'vegan', [], ['lentils']), up('feta', 'Add feta', 'feta', 4, 80, 'vegetarian', ['dairy'], ['feta'])],
      },
    ],
  },
  {
    key: 'sandwiches',
    words: /\b(sandwich(es)?|deli|subway|jersey mike'?s|jimmy john'?s|panera|firehouse|potbelly|jason'?s deli|which wich|hoagies?|subs?|wraps?)\b/,
    picks: [
      {
        key: 'steak-cheese-sub',
        name: 'Steak and cheese sub',
        portion: '12 inch',
        calories: 760,
        proteinG: 52,
        why: 'A foot of steak and melted cheese',
        diet: 'any',
        contains: ['dairy', 'gluten'],
        has: ['steak', 'cheese', 'bread'],
        powerUps: [up('double-meat', 'Double meat', 'double meat', 18, 130, 'any', [], ['steak'])],
      },
      {
        key: 'chicken-caesar-wrap',
        name: 'Chicken Caesar wrap',
        portion: '1 wrap',
        calories: 660,
        proteinG: 42,
        why: 'Grilled chicken, parmesan, all wrapped',
        diet: 'any',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['chicken', 'cheese', 'wrap'],
        powerUps: [up('double-chicken-sub', 'Double chicken', 'double chicken', 20, 120, 'any', [], ['chicken'])],
      },
      {
        key: 'turkey-sub',
        name: 'Turkey sub',
        portion: '12 inch',
        calories: 560,
        proteinG: 36,
        why: 'Stacked turkey on fresh bread',
        diet: 'any',
        contains: ['gluten'],
        has: ['turkey', 'bread'],
        powerUps: [up('double-turkey', 'Double meat', 'double meat', 18, 120, 'any', [], ['turkey']), ADD_CHEESE],
      },
      {
        key: 'tuna-sub',
        name: 'Tuna sub',
        portion: '6 inch',
        calories: 480,
        proteinG: 20,
        why: 'Tuna salad, a protein classic',
        diet: 'pescatarian',
        contains: ['fish', 'eggs', 'gluten'],
        has: ['tuna', 'bread'],
        powerUps: [up('make-it-12', 'Make it 12 inch', '12 inch', 20, 480, 'pescatarian', ['fish', 'eggs', 'gluten'], ['tuna', 'bread'])],
      },
      {
        key: 'caprese-panini',
        name: 'Mozzarella pesto panini',
        portion: '1 sandwich',
        calories: 720,
        proteinG: 30,
        why: 'Fresh mozzarella, warm and pressed',
        diet: 'vegetarian',
        contains: ['dairy', 'gluten', 'nuts'],
        has: ['cheese', 'bread'],
        powerUps: [up('egg-salad', 'Add egg salad', 'egg salad', 10, 180, 'vegetarian', ['eggs'], ['egg'])],
      },
    ],
  },
  {
    key: 'chicken',
    words: /\b(chick.?fil.?a|kfc|popeyes|raising cane'?s|wingstop|bojangles|nando'?s|wings|rotisserie|fried chicken|zaxby'?s|church'?s|buffalo wild wings|chicken)\b/,
    picks: [
      {
        key: 'rotisserie-half',
        name: 'Rotisserie half chicken',
        portion: 'Half chicken',
        calories: 620,
        proteinG: 70,
        why: 'Half a bird, the most protein here',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('beans-side', 'Side of beans', 'beans', 8, 150, 'vegan', [], ['beans'])],
      },
      {
        key: 'wings-10',
        name: 'Bone-in wings',
        portion: '10 wings',
        calories: 760,
        proteinG: 64,
        why: 'Ten wings in your sauce of choice',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('more-wings-5', 'Add 5 wings', '5 more wings', 32, 380, 'any', [], ['chicken'])],
      },
      {
        key: 'grilled-nuggets',
        name: 'Grilled nuggets',
        portion: '12 pieces',
        calories: 200,
        proteinG: 38,
        why: 'Almost pure grilled chicken',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('more-nuggets-grilled', 'Add 8 more', '8 more nuggets', 25, 130, 'any', [], ['chicken']), up('mac-side', 'Side of mac and cheese', 'mac and cheese', 8, 270, 'vegetarian', ['dairy', 'gluten'], ['pasta', 'cheese'])],
      },
      {
        key: 'tenders',
        name: 'Chicken tenders',
        portion: '4 pieces',
        calories: 520,
        proteinG: 40,
        why: 'Crispy all-white-meat tenders',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken'],
        powerUps: [up('more-tenders', 'Add 2 tenders', '2 more tenders', 20, 260, 'any', ['gluten'], ['chicken'])],
      },
      {
        key: 'grilled-chicken-sandwich-chicken',
        name: 'Grilled chicken sandwich',
        portion: '1 sandwich',
        calories: 420,
        proteinG: 30,
        why: 'Marinated, grilled and simple',
        diet: 'any',
        contains: ['gluten'],
        has: ['chicken', 'bun'],
        powerUps: [up('more-nuggets-grilled', 'Add 8 grilled nuggets', '8 grilled nuggets', 25, 130, 'any', [], ['chicken'])],
      },
    ],
  },
  {
    key: 'coffee',
    words: /\b(starbucks|dunkin'?|coffee|cafes?|caf[eé]s?|peet'?s|tim hortons|dutch bros|espresso|bakery|latte)\b/,
    picks: [
      {
        key: 'egg-bites-latte',
        name: 'Egg bites and a latte',
        portion: '2 egg bites and 1 grande',
        calories: 360,
        proteinG: 25,
        why: 'Eggs plus milk, the coffee shop power pair',
        diet: 'vegetarian',
        contains: ['eggs', 'dairy'],
        has: ['egg', 'cheese', 'milk'],
        powerUps: [up('venti', 'Make it a venti', 'a venti latte', 4, 60, 'vegetarian', ['dairy'], ['milk'])],
      },
      {
        key: 'protein-box',
        name: 'Eggs and cheese protein box',
        portion: '1 box',
        calories: 470,
        proteinG: 23,
        why: 'Eggs, cheese and nut butter',
        diet: 'vegetarian',
        contains: ['eggs', 'dairy', 'gluten', 'nuts'],
        has: ['egg', 'cheese', 'bread'],
        powerUps: [up('latte-side', 'Add a grande latte', 'a grande latte', 13, 190, 'vegetarian', ['dairy'], ['milk'])],
      },
      {
        key: 'sausage-sandwich',
        name: 'Sausage, egg and cheese sandwich',
        portion: '1 sandwich',
        calories: 500,
        proteinG: 22,
        why: 'Hot, quick and filling',
        diet: 'any',
        contains: ['eggs', 'dairy', 'gluten'],
        has: ['sausage', 'egg', 'cheese', 'bread'],
        powerUps: [up('latte-side', 'Add a grande latte', 'a grande latte', 13, 190, 'vegetarian', ['dairy'], ['milk'])],
      },
      {
        key: 'turkey-bacon-sandwich',
        name: 'Turkey bacon egg white sandwich',
        portion: '1 sandwich',
        calories: 230,
        proteinG: 17,
        why: 'Egg whites and turkey bacon',
        diet: 'any',
        contains: ['eggs', 'dairy', 'gluten'],
        has: ['turkey', 'egg', 'cheese', 'bread'],
        powerUps: [up('latte-side', 'Add a grande latte', 'a grande latte', 13, 190, 'vegetarian', ['dairy'], ['milk']), up('egg-bites', 'Add 2 egg bites', '2 egg bites', 12, 170, 'vegetarian', ['eggs', 'dairy'], ['egg', 'cheese'])],
      },
      {
        key: 'big-latte',
        name: 'Venti latte',
        portion: '1 venti',
        calories: 250,
        proteinG: 17,
        why: 'A big latte is a protein drink',
        diet: 'vegetarian',
        contains: ['dairy'],
        has: ['milk'],
        powerUps: [up('egg-bites', 'Add 2 egg bites', '2 egg bites', 12, 170, 'vegetarian', ['eggs', 'dairy'], ['egg', 'cheese'])],
      },
    ],
  },
  {
    key: 'bowls',
    words: /\b(sweetgreen|chopt|salads?|poke|just salad|bowls?|tender greens|dig inn|salad bar|grain bowl)\b/,
    picks: [
      {
        key: 'double-tuna-poke',
        name: 'Tuna poke bowl, double protein',
        portion: '1 bowl',
        calories: 700,
        proteinG: 55,
        why: 'Two scoops of ahi tuna',
        diet: 'pescatarian',
        contains: ['fish', 'soy'],
        has: ['tuna', 'rice'],
        powerUps: [EDAMAME],
      },
      {
        key: 'chicken-caesar-bowl',
        name: 'Chicken Caesar salad',
        portion: '1 bowl',
        calories: 520,
        proteinG: 40,
        why: 'A pile of chicken and parmesan',
        diet: 'any',
        contains: ['dairy', 'gluten', 'eggs'],
        has: ['chicken', 'cheese'],
        powerUps: [up('double-protein-bowl', 'Double protein', 'double protein', 25, 150, 'any', [], ['chicken']), ADD_EGG],
      },
      {
        key: 'harvest-bowl',
        name: 'Chicken harvest bowl',
        portion: '1 bowl',
        calories: 700,
        proteinG: 38,
        why: 'Chicken, quinoa and goat cheese',
        diet: 'any',
        contains: ['dairy', 'nuts'],
        has: ['chicken', 'quinoa', 'cheese'],
        powerUps: [up('double-protein-bowl', 'Double protein', 'double protein', 25, 150, 'any', [], ['chicken']), ADD_EGG],
      },
      {
        key: 'salmon-poke',
        name: 'Salmon poke bowl',
        portion: '1 bowl',
        calories: 620,
        proteinG: 38,
        why: 'Silky salmon over rice',
        diet: 'pescatarian',
        contains: ['fish', 'soy'],
        has: ['salmon', 'rice'],
        powerUps: [up('extra-salmon', 'Extra salmon', 'extra salmon', 17, 140, 'pescatarian', ['fish'], ['salmon']), EDAMAME],
      },
      {
        key: 'tofu-bowl',
        name: 'Tofu and edamame bowl',
        portion: '1 bowl',
        calories: 520,
        proteinG: 28,
        why: 'Two kinds of soy power',
        diet: 'vegan',
        contains: ['soy'],
        has: ['tofu', 'edamame', 'rice'],
        powerUps: [up('extra-tofu-bowl', 'Extra tofu', 'extra tofu', 10, 110, 'vegan', ['soy'], ['tofu'])],
      },
    ],
  },
  {
    key: 'bbq',
    words: /\b(bbq|barbecue|barbeque|smokehouse|brisket|dickey'?s|famous dave'?s|ribs?|pit)\b/,
    picks: [
      {
        key: 'bbq-half-chicken',
        name: 'Smoked half chicken',
        portion: 'Half chicken',
        calories: 620,
        proteinG: 68,
        why: 'Half a chicken, slow smoked',
        diet: 'any',
        contains: [],
        has: ['chicken'],
        powerUps: [up('baked-beans', 'Side of baked beans', 'baked beans', 8, 220, 'any', [], ['beans'])],
      },
      {
        key: 'brisket',
        name: 'Sliced brisket',
        portion: 'Half pound',
        calories: 620,
        proteinG: 56,
        why: 'Half a pound of smoked brisket',
        diet: 'any',
        contains: [],
        has: ['brisket'],
        powerUps: [up('more-brisket', 'Add a quarter pound', 'another quarter pound', 28, 310, 'any', [], ['brisket']), up('baked-beans', 'Side of baked beans', 'baked beans', 8, 220, 'any', [], ['beans'])],
      },
      {
        key: 'smoked-turkey',
        name: 'Smoked turkey plate',
        portion: 'Half pound',
        calories: 420,
        proteinG: 52,
        why: 'Lean, juicy and smoky',
        diet: 'any',
        contains: [],
        has: ['turkey'],
        powerUps: [up('baked-beans', 'Side of baked beans', 'baked beans', 8, 220, 'any', [], ['beans']), up('mac-side-bbq', 'Side of mac and cheese', 'mac and cheese', 8, 270, 'vegetarian', ['dairy', 'gluten'], ['pasta', 'cheese'])],
      },
      {
        key: 'pulled-pork',
        name: 'Pulled pork sandwich',
        portion: '1 sandwich',
        calories: 720,
        proteinG: 38,
        why: 'Smoked pork piled high',
        diet: 'any',
        contains: ['gluten'],
        has: ['pork', 'bun'],
        powerUps: [up('side-turkey', 'Side of smoked turkey', 'smoked turkey', 26, 110, 'any', [], ['turkey'])],
      },
      {
        key: 'ribs',
        name: 'Pork ribs',
        portion: 'Half rack',
        calories: 860,
        proteinG: 48,
        why: 'A half rack off the bone',
        diet: 'any',
        contains: [],
        has: ['pork'],
        powerUps: [up('side-turkey', 'Side of smoked turkey', 'smoked turkey', 26, 110, 'any', [], ['turkey'])],
      },
    ],
  },
];

/** The guide, reading in the app's language. */
export const EATING_OUT_GUIDE: readonly Guide[] = WRITTEN.map((g) => speaking(g, GUIDE_TEXT, EATING_OUT_ES));

export interface EatingPrefs {
  diet: Diet;
  avoid: readonly Avoid[];
  practices?: readonly Practice[];
  /** Pregnant: orders and power-ups that aren't safe then stay out. */
  expecting?: boolean;
}

/**
 * Better help 3: not suggested while pregnant (US food safety advice). Raw fish,
 * rare beef, cold deli meat, salads made at a deli counter, and eggs that can
 * come with a runny yolk.
 */
export const NOT_EXPECTING_OUT: ReadonlySet<string> = new Set(['salmon-sashimi', 'tuna-roll-edamame', 'beef-pho', 'turkey-sub', 'tuna-sub', 'double-tuna-poke', 'salmon-poke', 'chicken-bibimbap', 'steak-eggs']);
export const NOT_EXPECTING_UPS: ReadonlySet<string> = new Set(['nigiri', 'egg', 'fried-egg', 'egg-salad', 'extra-salmon']);

/** The kind of place a typed name means, or null when it isn't one the guide knows. */
export function cuisineFor(place: string): CuisineKey | null {
  const text = place.toLowerCase().replace(/[‘’]/g, "'");
  return (EATING_OUT_GUIDE.find((g) => g.words.test(text)) ?? EATING_OUT_GUIDE.find((g) => CUISINE_WORDS_ES[g.key]?.test(text)))?.key ?? null;
}

const fits = (x: { diet: Diet; contains: readonly Avoid[]; has: readonly string[]; name: string }, prefs: EatingPrefs) =>
  suitsDiet(x.diet, prefs.diet) && !x.contains.some((a) => prefs.avoid.includes(a)) && suitsPractices(english(x).name, x.has, prefs.practices ?? []);

/** A power-up fits on its own and with its dish (kosher: no cheese on the chicken). */
const upFits = (u: GuidePowerUp, p: GuidePick, prefs: EatingPrefs) =>
  fits(u, prefs) && suitsPractices(`${english(p).name} ${english(u).name}`, [...p.has, ...u.has], prefs.practices ?? []);

/** A kind of place's orders that fit how they eat, the most protein first, each with the power-ups that fit too. */
export function guidePicks(cuisine: CuisineKey, prefs: EatingPrefs): OutPick[] {
  const guide = EATING_OUT_GUIDE.find((g) => g.key === cuisine);
  if (!guide) return [];
  return guide.picks
    .filter((p) => fits(p, prefs) && !(prefs.expecting && NOT_EXPECTING_OUT.has(p.key)))
    .map((p) => ({
      key: p.key,
      name: p.name,
      portion: p.portion,
      calories: p.calories,
      proteinG: p.proteinG,
      why: p.why,
      powerUps: p.powerUps.filter((u) => upFits(u, p, prefs) && !(prefs.expecting && NOT_EXPECTING_UPS.has(u.key))).map(({ key, name, adds, proteinG, calories }) => ({ key, name, adds, proteinG, calories })),
    }))
    .sort((a, b) => b.proteinG - a.proteinG);
}

/** A place's name as typed, tidied: trimmed, spaces collapsed, at most 60 characters. Null when there's nothing to read. */
export function cleanPlace(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const place = v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  return /[\p{L}]/u.test(place) ? place : null;
}

/** Words that say where, but not which place: "at a restaurant", "from the drive thru". */
const NOT_A_PLACE = /^(restaurants?|places?|diners?|bars?|pubs?|cafes?|caf\u00e9s?|work|home|the office|office|school|a party|party|parties|weddings?|events?|drive.?thr(u|ough)|fast food( places?)?|takeout|take.?out|my \w+'?s?( house)?|friends?'?s?( house)?|my house|the mall|mall|airport|the airport|stadium|games?|movies?|night|lunch|dinner|breakfast)$/;

/** Stage 53: the same in Spanish ("en casa", "en la oficina", "en la mañana"). */
const NOT_A_PLACE_ES =
  /^(el|la|los|las|un|una|mi|mis|tu|su|restaurantes?|lugar(es)?|un lugar|bares?|cafeter[ií]as?|casa|mi casa|la casa|casa de \S+|trabajo|el trabajo|mi trabajo|oficina|la oficina|escuela|la escuela|universidad|la universidad|fiestas?|una fiesta|bodas?|una boda|eventos?|autoservicio|el autoservicio|comida r[aá]pida|centro comercial|el centro comercial|plaza|la plaza|aeropuerto|el aeropuerto|estadio|el estadio|cine|el cine|noche|la noche|ma[ñn]ana|la ma[ñn]ana|tarde|la tarde|desayuno|el desayuno|comida|la comida|almuerzo|el almuerzo|cena|la cena|serio|general|realidad|cuenta|todo|nada|algo|eso|esto|semana|la semana|el d[ií]a|d[ií]a|\d.*|\S+ minutos?)$/;

/**
 * The place in a message like "what should I get at Chipotle tonight?", for the
 * coach to open its power order. Null when no place is named.
 */
export function placeIn(text: string): string | null {
  const t = text.replace(/[\u2018\u2019]/g, "'").replace(/[¿¡]/g, '').replace(/\s+/g, ' ').trim();
  const m = /\b(?:at|from)\s+(.+)$/i.exec(t);
  if (m) return placeFrom(m[1], false);
  // Stage 53: "¿Qué pido en Chipotle esta noche?" The last "en" that names a
  // place wins ("pensando en comer en Chipotle en la noche" is Chipotle).
  const starts = [...t.matchAll(/(?:^|\s)en\s+/gi)].map((x) => (x.index ?? 0) + x[0].length);
  for (const at of starts.reverse()) {
    const place = placeFrom(t.slice(at), true);
    if (place) return place;
  }
  return null;
}

function placeFrom(words: string, spanish: boolean): string | null {
  if (spanish && NOT_A_PLACE_ES.test(words.replace(/[?.!,;:]+.*$/, '').trim().toLowerCase())) return null;
  const rest = words
    .replace(/[?.!,;:]+.*$/, '')
    .replace(/\s+en\s+.*$/i, spanish ? '' : '$&')
    .replace(/\s+\b(tonight|today|tomorrow|right now|now|later|again|this \w+|for (breakfast|lunch|dinner|a snack)|with \w+.*|and \w+.*|if \w+.*|so \w+.*)$/i, '')
    .replace(spanish ? /\s+(esta noche|hoy|ma[ñn]ana|ahorita|ahora|luego|m[aá]s tarde|otra vez|este \S+|esta \S+|para (desayunar|comer|cenar|almorzar|el desayuno|la comida|la cena|el almuerzo)|con \S+.*|y \S+.*|si \S+.*|porque.*|que \S+.*)$/i : /$^/, '')
    .replace(/^(the|a|an|this|that|some)\s+/i, '')
    .replace(spanish ? /^(el|la|los|las|un|una|este|esta|ese|esa)\s+/i : /$^/, '')
    .trim();
  if (!rest || rest.split(' ').length > 5 || NOT_A_PLACE.test(rest.toLowerCase()) || (spanish && NOT_A_PLACE_ES.test(rest.toLowerCase()))) return null;
  const place = cleanPlace(rest.replace(/(^|\s)(\p{Ll})/gu, (_, sp: string, ch: string) => sp + ch.toUpperCase()));
  return place;
}

/** A key that matches the same place however it's typed ("Chipotle", "chipotle "). */
export function placeKey(place: string): string {
  return place
    .toLowerCase()
    .replace(/[‘’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// ---------- The order ----------

export interface OrderLine {
  pick: OutPick;
  /** Keys of the power-ups added. */
  powerUps: readonly string[];
}

/** One order line's numbers, power-ups included. */
export function lineTotals(line: OrderLine): { proteinG: number; calories: number } {
  const ups = line.pick.powerUps.filter((u) => line.powerUps.includes(u.key));
  return {
    proteinG: Math.round(line.pick.proteinG + ups.reduce((n, u) => n + u.proteinG, 0)),
    calories: Math.round(line.pick.calories + ups.reduce((n, u) => n + u.calories, 0)),
  };
}

export function orderTotals(lines: readonly OrderLine[]): { proteinG: number; calories: number } {
  return lines.reduce(
    (t, l) => {
      const x = lineTotals(l);
      return { proteinG: t.proteinG + x.proteinG, calories: t.calories + x.calories };
    },
    { proteinG: 0, calories: 0 },
  );
}

/** What the logged meal is called: "Chicken burrito bowl with double chicken and cheese". */
export function lineName(line: OrderLine): string {
  const adds = line.pick.powerUps.filter((u) => line.powerUps.includes(u.key)).map((u) => u.adds);
  if (adds.length === 0) return line.pick.name;
  // Stage 53: "con ... y ..." in Spanish.
  const [withWord, andWord] = contentLanguage() === 'es' ? ['con', 'y'] : ['with', 'and'];
  const list = adds.length === 1 ? adds[0] : `${adds.slice(0, -1).join(', ')} ${andWord} ${adds[adds.length - 1]}`;
  return `${line.pick.name} ${withWord} ${list}`.slice(0, 120);
}
