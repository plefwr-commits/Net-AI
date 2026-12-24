// Stage 43: the plant garden and fiber.
//
// Every different plant eaten in a week (vegetables, fruit, beans, grains, nuts
// and seeds, herbs and spices) grows a flower in that week's garden, and 30 in
// a week is a full bloom. The idea comes from research linking the number of
// different plants people eat each week to a more varied gut microbiome. It
// only ever adds: nothing here counts against a meal.
//
// Plants are found on the phone, in a meal's name and (when it has them) its
// recipe's ingredients, so meals logged before Stage 43, offline, or from any
// source count too. When the AI's estimate names plants or fiber, those win.
//
// Fiber is the second star next to protein. A meal's fiber is the AI's or a
// recipe's number when there is one, otherwise an estimate from its plants.

import { speaking } from './contentLanguage.ts';
import { PLANT_DISHES_ES, PLANT_WORDS_ES, PLANTS_ES } from './es/plants.ts';

export type PlantGroup = 'veg' | 'fruit' | 'beans' | 'grains' | 'nuts' | 'herbs';

export const PLANT_GROUPS: readonly PlantGroup[] = ['veg', 'fruit', 'beans', 'grains', 'nuts', 'herbs'];

export interface Plant {
  key: string;
  name: string;
  group: PlantGroup;
  /** Grams of fiber this plant usually brings to one serving of a dish. */
  fiber: number;
}

/** A full garden: 30 different plants in one week. */
export const FULL_BLOOM = 30;

/** The week's garden celebrates at these counts. */
export const GARDEN_STAGES = [10, 20, FULL_BLOOM] as const;

/** Most plants one meal can hold, and most fiber one serving can be estimated at. */
export const MAX_PLANTS_PER_MEAL = 16;
export const MAX_FIBER_PER_SERVING = 30;

// [key, name, group, usual fiber per serving, ...other ways it's written]
// An alias ending ":n" sets that wording's own fiber (whole wheat toast has more
// than white toast). Aliases are lowercase; plurals are matched automatically.
type Row = readonly [string, string, PlantGroup, number, ...string[]];

const ROWS: readonly Row[] = [
  // ---------- vegetables
  ['artichoke', 'Artichoke', 'veg', 4],
  ['arugula', 'Arugula', 'veg', 0.5, 'rocket'],
  ['asparagus', 'Asparagus', 'veg', 2],
  ['avocado', 'Avocado', 'fruit', 5, 'guac', 'guacamole', 'avo'],
  ['bamboo shoots', 'Bamboo shoots', 'veg', 1, 'bamboo shoot'],
  ['bean sprouts', 'Bean sprouts', 'veg', 1, 'bean sprout', 'sprouts'],
  ['beet', 'Beet', 'veg', 2.5, 'beetroot', 'beets'],
  ['bell pepper', 'Bell pepper', 'veg', 1.5, 'bell peppers', 'sweet pepper', 'capsicum', 'red pepper', 'green pepper', 'yellow pepper', 'peppers', 'fajita'],
  ['bok choy', 'Bok choy', 'veg', 1, 'pak choi', 'bok choi'],
  ['broccoli', 'Broccoli', 'veg', 2.5, 'broccolini'],
  ['brussels sprouts', 'Brussels sprouts', 'veg', 3, 'brussel sprouts', 'brussels sprout', 'brussel sprout'],
  ['butternut squash', 'Butternut squash', 'veg', 3, 'butternut'],
  ['cabbage', 'Cabbage', 'veg', 2, 'coleslaw', 'slaw', 'sauerkraut', 'red cabbage'],
  ['carrot', 'Carrot', 'veg', 2],
  ['cauliflower', 'Cauliflower', 'veg', 2, 'cauli'],
  ['celery', 'Celery', 'veg', 1],
  ['chard', 'Chard', 'veg', 1.5, 'swiss chard'],
  ['chili pepper', 'Chili pepper', 'veg', 0.3, 'chili', 'chilli', 'chile', 'jalapeno', 'jalapeño', 'serrano', 'habanero', 'chipotle', 'sriracha', 'gochujang'],
  ['collard greens', 'Collard greens', 'veg', 2.5, 'collards', 'collard'],
  ['corn', 'Corn', 'grains', 2, 'sweetcorn', 'sweet corn', 'corn on the cob', 'elote', 'polenta', 'grits', 'cornbread', 'popcorn', 'tortilla chips', 'corn tortilla', 'tamale', 'arepa', 'nachos'],
  ['cucumber', 'Cucumber', 'veg', 0.5, 'cuke', 'pickle', 'tzatziki'],
  ['edamame', 'Edamame', 'beans', 5],
  ['eggplant', 'Eggplant', 'veg', 2.5, 'aubergine', 'baba ganoush', 'baba ghanoush'],
  ['fennel', 'Fennel', 'veg', 2],
  ['garlic', 'Garlic', 'veg', 0.1, 'aioli'],
  ['green beans', 'Green beans', 'veg', 2, 'green bean', 'string beans', 'haricots verts'],
  ['kale', 'Kale', 'veg', 1.5],
  ['leek', 'Leek', 'veg', 1],
  ['leafy greens', 'Leafy greens', 'veg', 1, 'greens', 'mixed greens', 'spring mix', 'salad', 'side salad', 'lettuce', 'romaine', 'iceberg', 'caesar'],
  ['mushroom', 'Mushroom', 'veg', 1, 'mushrooms', 'shiitake', 'portobello', 'cremini', 'champignon'],
  ['okra', 'Okra', 'veg', 3, 'gumbo'],
  ['olive', 'Olive', 'fruit', 1, 'olives', 'olive oil', 'kalamata', 'tapenade'],
  ['onion', 'Onion', 'veg', 0.5, 'onions', 'shallot', 'scallion', 'green onion', 'spring onion', 'chives'],
  ['parsnip', 'Parsnip', 'veg', 3],
  ['peas', 'Peas', 'veg', 4, 'pea', 'green peas', 'snap peas', 'snow peas', 'sugar snap'],
  ['potato', 'Potato', 'veg', 3, 'potatoes', 'fries', 'french fries', 'hash brown', 'hash browns', 'mashed potato', 'tater tots', 'hash', 'potato chips', 'crisps', 'baked potato', 'wedges', 'gnocchi'],
  ['pumpkin', 'Pumpkin', 'veg', 2.5],
  ['radish', 'Radish', 'veg', 0.5, 'daikon'],
  ['seaweed', 'Seaweed', 'veg', 0.5, 'nori', 'wakame', 'kelp'],
  ['spinach', 'Spinach', 'veg', 1.5, 'saag', 'palak'],
  ['sweet potato', 'Sweet potato', 'veg', 4, 'sweet potatoes', 'yam', 'yams', 'sweet potato fries'],
  ['tomato', 'Tomato', 'fruit', 1.5, 'tomatoes', 'cherry tomatoes', 'salsa', 'marinara', 'tomato sauce', 'pico de gallo', 'bruschetta', 'gazpacho', 'shakshuka', 'caprese', 'passata', 'arrabbiata', 'bolognese'],
  ['turnip', 'Turnip', 'veg', 2],
  ['watercress', 'Watercress', 'veg', 0.3, 'cress'],
  ['zucchini', 'Zucchini', 'veg', 1.5, 'courgette', 'zoodles'],
  ['cassava', 'Cassava', 'veg', 2, 'yuca', 'tapioca', 'fufu', 'garri'],
  ['plantain', 'Plantain', 'fruit', 2.5, 'plantains', 'tostones', 'maduros'],
  ['jicama', 'Jicama', 'veg', 3],
  ['bitter melon', 'Bitter melon', 'veg', 2.5, 'ampalaya', 'karela'],
  ['taro', 'Taro', 'veg', 4],
  ['mixed vegetables', 'Mixed vegetables', 'veg', 2.5, 'veggie', 'veggies', 'vegetable', 'mixed veg', 'veg', 'crudites', 'crudités'],
  // ---------- fruit
  ['apple', 'Apple', 'fruit', 4, 'apples', 'applesauce'],
  ['apricot', 'Apricot', 'fruit', 1.5],
  ['banana', 'Banana', 'fruit', 3],
  ['blackberry', 'Blackberries', 'fruit', 4, 'blackberries'],
  ['blueberry', 'Blueberries', 'fruit', 3, 'blueberries'],
  ['berries', 'Mixed berries', 'fruit', 3.5, 'berry', 'mixed berries', 'acai', 'açaí'],
  ['cherry', 'Cherries', 'fruit', 2.5, 'cherries'],
  ['coconut', 'Coconut', 'nuts', 2, 'coconut milk', 'coconut flakes'],
  ['cranberry', 'Cranberries', 'fruit', 1.5, 'cranberries', 'craisins'],
  ['date', 'Dates', 'fruit', 2, 'dates', 'medjool'],
  ['dragon fruit', 'Dragon fruit', 'fruit', 3, 'pitaya'],
  ['fig', 'Figs', 'fruit', 3, 'figs'],
  ['grape', 'Grapes', 'fruit', 1, 'grapes', 'raisins', 'raisin', 'sultanas'],
  ['grapefruit', 'Grapefruit', 'fruit', 2],
  ['guava', 'Guava', 'fruit', 3],
  ['kiwi', 'Kiwi', 'fruit', 2.5, 'kiwifruit'],
  ['lemon', 'Lemon', 'fruit', 0.2, 'lemons', 'lemonade', 'lemon juice'],
  ['lime', 'Lime', 'fruit', 0.2, 'limes', 'lime juice'],
  ['mango', 'Mango', 'fruit', 2.5, 'mangoes', 'mangos', 'lassi'],
  ['melon', 'Melon', 'fruit', 1, 'cantaloupe', 'honeydew'],
  ['orange', 'Orange', 'fruit', 3, 'oranges', 'clementine', 'mandarin', 'tangerine', 'satsuma', 'oj', 'orange juice'],
  ['papaya', 'Papaya', 'fruit', 2.5],
  ['passion fruit', 'Passion fruit', 'fruit', 2, 'passionfruit'],
  ['peach', 'Peach', 'fruit', 2, 'peaches', 'nectarine', 'nectarines'],
  ['pear', 'Pear', 'fruit', 5, 'pears'],
  ['persimmon', 'Persimmon', 'fruit', 3],
  ['pineapple', 'Pineapple', 'fruit', 2],
  ['plum', 'Plums', 'fruit', 1, 'plums', 'prune', 'prunes'],
  ['pomegranate', 'Pomegranate', 'fruit', 3.5],
  ['raspberry', 'Raspberries', 'fruit', 4, 'raspberries'],
  ['strawberry', 'Strawberries', 'fruit', 3, 'strawberries'],
  ['watermelon', 'Watermelon', 'fruit', 0.5],
  ['jackfruit', 'Jackfruit', 'fruit', 2.5],
  ['lychee', 'Lychee', 'fruit', 1, 'lychees', 'litchi'],
  ['mixed fruit', 'Mixed fruit', 'fruit', 2.5, 'fruit', 'fruit cup', 'fruit bowl'],
  // ---------- beans, lentils and peas
  ['black beans', 'Black beans', 'beans', 7.5, 'black bean', 'frijoles negros'],
  ['chickpeas', 'Chickpeas', 'beans', 6, 'chickpea', 'garbanzo', 'garbanzos', 'hummus', 'houmous', 'falafel', 'chana', 'chole', 'chana masala'],
  ['kidney beans', 'Kidney beans', 'beans', 6.5, 'kidney bean', 'rajma'],
  ['lentils', 'Lentils', 'beans', 8, 'lentil', 'dal', 'dhal', 'daal', 'masoor'],
  ['pinto beans', 'Pinto beans', 'beans', 7.5, 'pinto bean', 'refried beans', 'frijoles'],
  ['white beans', 'White beans', 'beans', 6, 'cannellini', 'navy beans', 'great northern', 'butter beans', 'lima beans', 'baked beans'],
  ['beans', 'Beans', 'beans', 6.5, 'bean', 'mixed beans', 'three bean', 'bean chili'],
  ['soybeans', 'Soy', 'beans', 2, 'soy', 'tofu', 'tempeh', 'soy milk', 'soymilk', 'miso', 'natto', 'soy sauce:0', 'tamari:0'],
  ['peanut', 'Peanuts', 'nuts', 2, 'peanuts', 'peanut butter', 'pb', 'satay', 'pad thai'],
  ['black-eyed peas', 'Black-eyed peas', 'beans', 5.5, 'black eyed peas', 'blackeyed peas', 'akara', 'moi moi'],
  ['mung beans', 'Mung beans', 'beans', 7.5, 'mung bean', 'moong', 'munggo'],
  ['split peas', 'Split peas', 'beans', 8, 'split pea'],
  // ---------- grains
  ['oats', 'Oats', 'grains', 4, 'oat', 'oatmeal', 'porridge', 'overnight oats', 'granola', 'muesli', 'oat milk', 'oatmilk'],
  ['rice', 'Rice', 'grains', 0.6, 'white rice', 'fried rice', 'risotto', 'congee', 'paella', 'rice bowl', 'sushi rice', 'pilaf', 'arroz', 'rice noodles', 'pho', 'rice cake', 'rice cakes', 'mochi'],
  ['brown rice', 'Brown rice', 'grains', 3.5, 'wild rice', 'red rice', 'black rice'],
  ['wheat', 'Wheat', 'grains', 2, 'bread', 'toast', 'bagel', 'sandwich', 'sub', 'wrap', 'tortilla', 'flour tortilla', 'pita', 'naan', 'roti', 'chapati', 'paratha', 'pasta', 'spaghetti', 'penne', 'macaroni', 'mac and cheese', 'lasagna', 'linguine', 'fettuccine', 'ravioli', 'tortellini', 'noodles', 'ramen', 'udon', 'lo mein', 'couscous', 'bulgur', 'tabbouleh', 'seitan', 'pancake', 'pancakes', 'waffle', 'waffles', 'crepe', 'muffin', 'croissant', 'biscuit', 'cracker', 'crackers', 'pretzel', 'burrito', 'quesadilla', 'dumpling', 'dumplings', 'bun', 'burger', 'english muffin', 'sourdough', 'ciabatta', 'baguette', 'cereal', 'wheat', 'farro', 'freekeh', 'spelt', 'pandesal', 'chin chin', 'whole wheat:4', 'whole grain:4', 'wholegrain:4', 'wholemeal:4', 'multigrain:4', 'whole wheat pasta:6', 'bran:5', 'shredded wheat:6', 'weetabix:4'],
  ['quinoa', 'Quinoa', 'grains', 3],
  ['barley', 'Barley', 'grains', 4],
  ['rye', 'Rye', 'grains', 3, 'pumpernickel', 'crispbread'],
  ['buckwheat', 'Buckwheat', 'grains', 3, 'soba', 'kasha'],
  ['millet', 'Millet', 'grains', 2],
  ['sorghum', 'Sorghum', 'grains', 3],
  ['amaranth', 'Amaranth', 'grains', 3],
  ['teff', 'Teff', 'grains', 4, 'injera'],
  // ---------- nuts and seeds
  ['almond', 'Almonds', 'nuts', 3.5, 'almonds', 'almond butter', 'almond milk:0.5', 'marzipan'],
  ['cashew', 'Cashews', 'nuts', 1, 'cashews', 'cashew butter'],
  ['walnut', 'Walnuts', 'nuts', 2, 'walnuts'],
  ['pecan', 'Pecans', 'nuts', 2.5, 'pecans'],
  ['pistachio', 'Pistachios', 'nuts', 3, 'pistachios'],
  ['hazelnut', 'Hazelnuts', 'nuts', 2.5, 'hazelnuts', 'nutella'],
  ['macadamia', 'Macadamias', 'nuts', 2.5, 'macadamias'],
  ['brazil nut', 'Brazil nuts', 'nuts', 2, 'brazil nuts'],
  ['pine nuts', 'Pine nuts', 'nuts', 1, 'pine nut', 'pesto'],
  ['nuts', 'Mixed nuts', 'nuts', 2.5, 'mixed nuts', 'trail mix', 'nut butter'],
  ['chia', 'Chia seeds', 'nuts', 5, 'chia seeds', 'chia pudding'],
  ['flax', 'Flaxseed', 'nuts', 3, 'flaxseed', 'flax seeds', 'linseed'],
  ['hemp', 'Hemp seeds', 'nuts', 1, 'hemp seeds', 'hemp hearts'],
  ['pumpkin seeds', 'Pumpkin seeds', 'nuts', 1.5, 'pepitas', 'pumpkin seed'],
  ['sesame', 'Sesame', 'nuts', 1, 'sesame seeds', 'tahini', 'sesame oil:0'],
  ['sunflower seeds', 'Sunflower seeds', 'nuts', 2, 'sunflower seed', 'sunflower butter'],
  // ---------- herbs, spices and more
  ['basil', 'Basil', 'herbs', 0],
  ['cilantro', 'Cilantro', 'herbs', 0, 'coriander'],
  ['parsley', 'Parsley', 'herbs', 0],
  ['mint', 'Mint', 'herbs', 0, 'mojito'],
  ['dill', 'Dill', 'herbs', 0],
  ['rosemary', 'Rosemary', 'herbs', 0],
  ['thyme', 'Thyme', 'herbs', 0],
  ['oregano', 'Oregano', 'herbs', 0],
  ['ginger', 'Ginger', 'herbs', 0.2, 'gingerbread'],
  ['turmeric', 'Turmeric', 'herbs', 0.2, 'golden milk', 'haldi'],
  ['cinnamon', 'Cinnamon', 'herbs', 0.5],
  ['cumin', 'Cumin', 'herbs', 0.2, 'jeera'],
  ['paprika', 'Paprika', 'herbs', 0.2],
  ['curry spices', 'Curry spices', 'herbs', 0.5, 'curry', 'garam masala', 'masala', 'adobo', 'jerk', 'berbere', 'suya', 'za\'atar', 'zaatar', 'ras el hanout', 'five spice'],
  ['lemongrass', 'Lemongrass', 'herbs', 0],
  ['vanilla', 'Vanilla', 'herbs', 0],
  ['cocoa', 'Cocoa', 'herbs', 1.5, 'cacao', 'dark chocolate', 'chocolate', 'mole'],
  ['coffee', 'Coffee', 'herbs', 0, 'espresso', 'latte', 'cappuccino', 'americano', 'cold brew', 'flat white', 'mocha', 'macchiato'],
  ['tea', 'Tea', 'herbs', 0, 'green tea', 'black tea', 'matcha', 'chai', 'herbal tea', 'oolong', 'rooibos'],
];

// Dishes whose name gives away plants that aren't written in it.
const DISHES: Readonly<Record<string, readonly string[]>> = {
  'pb&j': ['peanut', 'grape', 'wheat'],
  'pbj': ['peanut', 'grape', 'wheat'],
  'chili con carne': ['beans', 'tomato', 'onion', 'chili pepper'],
  'minestrone': ['beans', 'tomato', 'carrot', 'celery', 'wheat'],
  'ratatouille': ['eggplant', 'zucchini', 'tomato', 'bell pepper', 'onion'],
  'stir fry': ['bell pepper', 'broccoli', 'onion'],
  'stir-fry': ['bell pepper', 'broccoli', 'onion'],
  'pizza': ['tomato', 'wheat'],
  'sushi': ['rice', 'seaweed'],
  'maki': ['rice', 'seaweed'],
  'onigiri': ['rice', 'seaweed'],
  'jollof': ['rice', 'tomato', 'bell pepper', 'onion'],
  'biryani': ['rice', 'onion', 'curry spices'],
  'tikka masala': ['tomato', 'onion', 'curry spices'],
  'potato salad': ['potato', 'onion', 'celery'],
  'pasta salad': ['wheat', 'tomato', 'bell pepper'],
  'tuna salad': ['celery', 'onion'],
  'chicken salad': ['celery', 'onion'],
  'egg salad': ['celery', 'onion'],
  'mixed vegetables': ['carrot', 'peas', 'corn', 'green beans'],
  'fruit salad': ['melon', 'grape', 'strawberry', 'pineapple'],
  'buddha bowl': ['chickpeas', 'leafy greens', 'sweet potato', 'quinoa'],
  'burrito bowl': ['rice', 'black beans', 'tomato', 'corn', 'leafy greens'],
  'poke bowl': ['rice', 'seaweed', 'cucumber', 'avocado'],
  'greek salad': ['tomato', 'cucumber', 'olive', 'onion'],
  'tabbouleh': ['parsley', 'tomato', 'wheat', 'mint'],
  'gado gado': ['peanut', 'bean sprouts', 'potato', 'cabbage'],
  'pad thai': ['rice', 'peanut', 'bean sprouts'],
  'dolma': ['grape', 'rice'],
  'pesto': ['basil', 'pine nuts', 'garlic'],
  'sinigang': ['tomato', 'radish', 'okra'],
  'pinakbet': ['bitter melon', 'eggplant', 'okra', 'pumpkin'],
  'egusi': ['pumpkin seeds', 'spinach'],
  'efo riro': ['spinach', 'bell pepper'],
  'fattoush': ['leafy greens', 'tomato', 'cucumber', 'wheat'],
  'mujaddara': ['lentils', 'rice', 'onion'],
  'koshari': ['lentils', 'rice', 'wheat', 'chickpeas', 'tomato'],
  'ful medames': ['white beans'],
  'chana masala': ['chickpeas', 'tomato', 'onion', 'curry spices'],
  'pozole': ['corn'],
  'enchiladas': ['corn', 'chili pepper'],
  'guacamole': ['avocado', 'lime', 'onion', 'cilantro'],
  'salsa': ['tomato', 'onion', 'cilantro'],
  'hummus': ['chickpeas', 'sesame', 'lemon'],
  'trail mix': ['nuts', 'grape'],
  'smoothie bowl': ['banana', 'berries'],
  'acai bowl': ['berries', 'banana', 'oats'],
  'caprese': ['tomato', 'basil'],
  'shakshuka': ['tomato', 'bell pepper', 'onion'],
  'coleslaw': ['cabbage', 'carrot'],
  'baba ganoush': ['eggplant', 'sesame'],
  // Stage 53: "pan" is Spanish bread, so English cooking words that use it count nothing.
  'sheet pan': [],
  'sheet-pan': [],
  'pan seared': [],
  'pan-seared': [],
  'pan fried': [],
  'pan-fried': [],
  'pan roasted': [],
  'pan-roasted': [],
  'frying pan': [],
  'peter pan': [],
  // And "papa" is a Spanish potato.
  'papa johns': [],
  'papa john\'s': [],
  ...PLANT_DISHES_ES,
};

const NAME_ONLY = new Set(['name']);

/** Every plant, keyed. Names read in the app's language. */
export const PLANTS: ReadonlyMap<string, Plant> = new Map(
  ROWS.map(([key, name, group, fiber]) => [key, speaking<Plant>({ key, name, group, fiber }, NAME_ONLY, PLANTS_ES)]),
);

export function plantByKey(key: string): Plant | undefined {
  return PLANTS.get(key);
}

interface Alias {
  phrase: string;
  key: string;
  fiber: number;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\&]/g, (c) => `\\${c}`);

/** "berry" also matches "berries", "tomato" "tomatoes", and anything takes an s. */
function pluralPattern(phrase: string): string {
  const e = escape(phrase);
  if (/[^aeiou]y$/.test(phrase)) return `${escape(phrase.slice(0, -1))}(?:y|ies)`;
  if (/(o|s|sh|ch|x)$/.test(phrase)) return `${e}(?:es|s)?`;
  return `${e}s?`;
}

// "salsa de ajo" is a garlic sauce, not a tomato salsa: the word "salsa" alone
// doesn't count when Spanish names what the sauce is made of.
const boundary = (pattern: string, phrase = '') =>
  new RegExp(`(^|[^a-z0-9])(${pattern})(?=$|[^a-z0-9])${phrase === 'salsa' ? '(?! (?:de|para|con) )' : ''}`, 'g');

// Dishes first (longest name first), then plant wordings (longest first, so
// "sweet potato" wins over "potato" and "peanut butter" over "butter"). Each
// matched span is blanked so a shorter wording inside it can't count again.
const DISH_PATTERNS: readonly { phrase: string; keys: readonly string[]; re: RegExp }[] = Object.entries(DISHES)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([phrase, keys]) => ({ phrase, keys, re: boundary(pluralPattern(phrase), phrase) }));

const ALIASES: readonly (Alias & { re: RegExp })[] = (() => {
  const out: Alias[] = [];
  for (const [key, name, , fiber, ...aliases] of ROWS) {
    const seen = new Set<string>();
    for (const raw of [key, name.toLowerCase(), ...aliases, ...(PLANT_WORDS_ES[key] ?? [])]) {
      const [phrase, own] = raw.split(':');
      if (!phrase || seen.has(phrase)) continue;
      seen.add(phrase);
      out.push({ phrase, key, fiber: own === undefined ? fiber : Number(own) });
    }
  }
  return out.sort((a, b) => b.phrase.length - a.phrase.length).map((a) => ({ ...a, re: boundary(pluralPattern(a.phrase), a.phrase) }));
})();

const blank = (text: string, re: RegExp) => {
  re.lastIndex = 0;
  return text.replace(re, (_m, lead: string, word: string) => `${lead}${' '.repeat(word.length)}`);
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '\'');
}

export interface FoundPlant {
  key: string;
  /** Fiber this wording brings (whole wheat toast more than white toast). */
  fiber: number;
}

/** The plants written in some text (a meal's name, a recipe's ingredients), each once, in the order found. */
export function findPlants(text: string): FoundPlant[] {
  let rest = ` ${normalize(text)} `;
  const found = new Map<string, FoundPlant>();
  const add = (key: string, fiber: number) => {
    const prev = found.get(key);
    // The same plant written two ways counts once, at its higher fiber.
    if (!prev || fiber > prev.fiber) found.set(key, { key, fiber });
  };
  for (const dish of DISH_PATTERNS) {
    dish.re.lastIndex = 0;
    if (!dish.re.test(rest)) continue;
    for (const raw of dish.keys) {
      // "soybeans:0": soy sauce is soy, with none of its fiber.
      const [key, own] = raw.split(':');
      add(key, own === undefined ? (PLANTS.get(key)?.fiber ?? 0) : Number(own));
    }
    rest = blank(rest, dish.re);
  }
  for (const alias of ALIASES) {
    alias.re.lastIndex = 0;
    if (!alias.re.test(rest)) continue;
    add(alias.key, alias.fiber);
    rest = blank(rest, alias.re);
  }
  return [...found.values()].slice(0, MAX_PLANTS_PER_MEAL);
}

/** Juice keeps a fruit's plant but little of its fiber. */
const JUICE = /\b(juice|juiced|soda|syrup|jam|jelly|marmalade|ketchup|candy|gummies|gummy|jugos?|refrescos?|jarabe|mermelada|catsup|caramelos?|gomitas?|aguas? frescas?|agua de)\b/;
const JUICE_SHARE = 0.15;

/** Name-only answers, kept because Home asks about the same meals on every render. */
const byName = new Map<string, { plants: readonly string[]; fiberG: number }>();
const BY_NAME_MAX = 600;

/** Plant keys and estimated fiber per serving for a meal's name and (optional) ingredients. */
export function plantsAndFiber(foodName: string, ingredients: readonly string[] = []): { plants: string[]; fiberG: number } {
  if (ingredients.length === 0) {
    let hit = byName.get(foodName);
    if (!hit) {
      hit = findPlantsAndFiber(foodName, []);
      if (byName.size >= BY_NAME_MAX) byName.clear();
      byName.set(foodName, hit);
    }
    return { plants: [...hit.plants], fiberG: hit.fiberG };
  }
  return findPlantsAndFiber(foodName, ingredients);
}

function findPlantsAndFiber(foodName: string, ingredients: readonly string[]): { plants: string[]; fiberG: number } {
  const text = [foodName, ...ingredients].join(' \n ');
  const found = findPlants(text);
  const share = JUICE.test(normalize(foodName)) ? JUICE_SHARE : 1;
  // A long ingredient list names small amounts of many things: the more plants,
  // the less each one brings to a single serving.
  const spread = found.length > 6 ? 6 / found.length + (1 - 6 / found.length) * 0.5 : 1;
  const fiber = found.reduce((sum, p) => sum + p.fiber, 0) * share * spread;
  return { plants: found.map((p) => p.key), fiberG: clampFiber(fiber) };
}

export function clampFiber(g: number): number {
  if (!Number.isFinite(g) || g < 0) return 0;
  return Math.round(Math.min(MAX_FIBER_PER_SERVING, g) * 10) / 10;
}

/** Keeps only plant keys the app knows, each once. */
export function cleanPlantKeys(keys: unknown): string[] {
  if (!Array.isArray(keys)) return [];
  const out: string[] = [];
  for (const k of keys) {
    if (typeof k !== 'string') continue;
    const key = PLANTS.has(k) ? k : findPlants(k)[0]?.key;
    if (key && !out.includes(key)) out.push(key);
    if (out.length >= MAX_PLANTS_PER_MEAL) break;
  }
  return out;
}

// ---------- fiber target

/**
 * Fiber per day: 14g for every 1,000 calories the body uses (the US Dietary
 * Guidelines' rule), between 21g and 38g. It uses maintenance calories, so a
 * plan to lose weight never lowers it; pregnancy and breastfeeding get at least 28g.
 */
export function fiberTargetG(maintainCalories: number, pregnantOrBreastfeeding: boolean): number {
  const base = Math.round((14 * maintainCalories) / 1000);
  const clamped = Math.max(21, Math.min(38, Number.isFinite(base) ? base : 28));
  return pregnantOrBreastfeeding ? Math.max(28, clamped) : clamped;
}

// ---------- the week's garden

export interface GardenMeal {
  id: string;
  foodName: string;
  /** App day the meal was eaten. */
  date: string;
  loggedAt: string;
  servings: number;
  /** Stored plant keys (AI or recipe), or null to find them in the name. */
  plants: readonly string[] | null;
  /** Stored fiber per serving, or null to estimate it. */
  fiberGPerServing: number | null;
}

export interface GardenFlower {
  plant: Plant;
  /** When it was first eaten this week. */
  firstDate: string;
  firstMealId: string;
  firstFood: string;
  /** How many meals this week had it. */
  times: number;
}

export interface Garden {
  weekStart: string;
  flowers: GardenFlower[];
  count: number;
  byGroup: Record<PlantGroup, number>;
  /** The highest of GARDEN_STAGES reached, or 0. */
  stage: number;
}

/** A meal's plants: stored ones, or the ones in its name. */
export function mealPlants(meal: Pick<GardenMeal, 'plants' | 'foodName'>): string[] {
  const stored = meal.plants ? cleanPlantKeys(meal.plants) : [];
  return stored.length > 0 ? stored : plantsAndFiber(meal.foodName).plants;
}

/** A meal's fiber in grams, for the portion eaten. */
export function mealFiber(meal: Pick<GardenMeal, 'fiberGPerServing' | 'foodName' | 'servings'>): number {
  const per = meal.fiberGPerServing ?? plantsAndFiber(meal.foodName).fiberG;
  return Math.round(per * meal.servings * 10) / 10;
}

/** The garden for the week starting `weekStart` (a Monday) from meals in that week. */
export function gardenFor(weekStartDate: string, weekEnd: string, meals: readonly GardenMeal[]): Garden {
  const inWeek = meals.filter((m) => m.date >= weekStartDate && m.date <= weekEnd).sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt));
  const flowers = new Map<string, GardenFlower>();
  for (const meal of inWeek) {
    for (const key of mealPlants(meal)) {
      const plant = PLANTS.get(key);
      if (!plant) continue;
      const had = flowers.get(key);
      if (had) had.times += 1;
      else flowers.set(key, { plant, firstDate: meal.date, firstMealId: meal.id, firstFood: meal.foodName, times: 1 });
    }
  }
  const list = [...flowers.values()];
  const byGroup = Object.fromEntries(PLANT_GROUPS.map((g) => [g, list.filter((f) => f.plant.group === g).length])) as Record<PlantGroup, number>;
  const count = list.length;
  const stage = [...GARDEN_STAGES].reverse().find((s) => count >= s) ?? 0;
  return { weekStart: weekStartDate, flowers: list, count, byGroup, stage };
}

/** Plants in `meal` that the week hadn't had before it (for the "+2 new plants" chip). */
export function newPlantsIn(mealId: string, garden: Garden): Plant[] {
  return garden.flowers.filter((f) => f.firstMealId === mealId).map((f) => f.plant);
}

/** Fiber eaten on one app day. */
export function fiberOn(date: string, meals: readonly GardenMeal[]): number {
  return Math.round(meals.filter((m) => m.date === date).reduce((sum, m) => sum + mealFiber(m), 0) * 10) / 10;
}

// ---------- easy adds

export interface EasyAdd {
  key: string;
  /** How to slip it into a day, in a few words. */
  idea: string;
  /** What goes on the shopping list. */
  shop: string;
}

const ADD_TEXT = new Set(['idea', 'shop']);

/** Plants that are easy to add to a day, each with one simple idea, in the app's language. */
export const EASY_ADDS: readonly EasyAdd[] = ([
  { key: 'berries', idea: 'A handful on yogurt or oats', shop: 'Frozen mixed berries' },
  { key: 'spinach', idea: 'Wilt a fistful into eggs or pasta', shop: 'Baby spinach' },
  { key: 'chickpeas', idea: 'Toss on a salad or roast them crispy', shop: 'Canned chickpeas' },
  { key: 'chia', idea: 'A spoonful in a smoothie or oats', shop: 'Chia seeds' },
  { key: 'black beans', idea: 'Into eggs, a wrap or a rice bowl', shop: 'Canned black beans' },
  { key: 'avocado', idea: 'Half on toast or in a bowl', shop: 'Avocados' },
  { key: 'carrot', idea: 'Sticks with hummus for a snack', shop: 'Carrots' },
  { key: 'apple', idea: 'Sliced with peanut butter', shop: 'Apples' },
  { key: 'walnut', idea: 'A small handful as a snack', shop: 'Walnuts' },
  { key: 'lentils', idea: 'Stir cooked lentils into soup or sauce', shop: 'Lentils' },
  { key: 'kiwi', idea: 'Two kiwis as a snack', shop: 'Kiwis' },
  { key: 'broccoli', idea: 'Steam a side with dinner', shop: 'Broccoli' },
  { key: 'pumpkin seeds', idea: 'Sprinkle on soup or salad', shop: 'Pumpkin seeds' },
  { key: 'edamame', idea: 'A bowl of edamame as a snack', shop: 'Frozen edamame' },
  { key: 'bell pepper', idea: 'Strips with dip, or into a stir-fry', shop: 'Bell peppers' },
  { key: 'pear', idea: 'A pear with cheese', shop: 'Pears' },
  { key: 'quinoa', idea: 'Swap it in for rice once', shop: 'Quinoa' },
  { key: 'raspberry', idea: 'Frozen ones thaw fast on oats', shop: 'Frozen raspberries' },
  { key: 'mushroom', idea: 'Into an omelet or a pasta sauce', shop: 'Mushrooms' },
  { key: 'flax', idea: 'A spoonful of ground flax in oats', shop: 'Ground flaxseed' },
  { key: 'tomato', idea: 'Cherry tomatoes on the side', shop: 'Cherry tomatoes' },
  { key: 'sweet potato', idea: 'Roast wedges with dinner', shop: 'Sweet potatoes' },
  { key: 'almond', idea: 'A small handful as a snack', shop: 'Almonds' },
  { key: 'kale', idea: 'Into a smoothie or a soup', shop: 'Kale' },
  { key: 'oats', idea: 'Overnight oats for breakfast', shop: 'Rolled oats' },
  { key: 'banana', idea: 'With peanut butter before a workout', shop: 'Bananas' },
  { key: 'cucumber', idea: 'Slices with a sandwich', shop: 'Cucumbers' },
  { key: 'cilantro', idea: 'Chopped over tacos or rice', shop: 'Cilantro' },
  { key: 'ginger', idea: 'Grate into tea or a stir-fry', shop: 'Fresh ginger' },
  { key: 'mango', idea: 'Frozen cubes in a smoothie', shop: 'Frozen mango' },
] satisfies EasyAdd[]).map((a) => speaking(a, ADD_TEXT, PLANTS_ES));

/** Up to `count` easy adds the week doesn't have yet, rotating with the day so they don't go stale. */
export function easyAddsFor(garden: Garden, avoid: readonly string[], dayNumber: number, count = 3): EasyAdd[] {
  const have = new Set(garden.flowers.map((f) => f.plant.key));
  const skip = new Set(avoid);
  const open = EASY_ADDS.filter((a) => !have.has(a.key) && !skip.has(a.key));
  if (open.length === 0) return [];
  const start = ((dayNumber % open.length) + open.length) % open.length;
  return [...open.slice(start), ...open.slice(0, start)].slice(0, count);
}

/**
 * Plants an "avoid" choice rules out of suggestions (a nut allergy rules out peanuts too).
 * `expecting` leaves out flax, one to ask about first while pregnant or breastfeeding,
 * as the food check says.
 */
export function plantsAvoided(avoid: readonly string[], expecting = false): string[] {
  const out: string[] = expecting ? ['flax'] : [];
  const seeds = new Set(['chia', 'flax', 'hemp', 'pumpkin seeds', 'sunflower seeds', 'sesame', 'coconut']);
  if (avoid.includes('nuts')) out.push(...[...PLANTS.values()].filter((p) => p.group === 'nuts' && !seeds.has(p.key)).map((p) => p.key));
  if (avoid.includes('soy')) out.push('soybeans', 'edamame');
  if (avoid.includes('gluten')) out.push('wheat', 'barley', 'rye');
  return out;
}
