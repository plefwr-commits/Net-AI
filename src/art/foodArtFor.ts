// Which drawing suits a food, from its name. It reads the dish first ("Chicken
// and spinach salad" is a salad), then what's in it ("Salmon with quinoa" is a
// fish), and only looks past "with" when nothing before it says. English and
// Spanish. Anything it can't place gets a plate.

import type { CuisineKey } from '@core/eatingOut.ts';

import type { FoodArtName } from './foodArt.ts';

type Rule = readonly [FoodArtName, RegExp];

/** Dishes: the shape of the whole thing. Earlier rules win. */
const DISHES: readonly Rule[] = [
  ['pizza', /pizza|calzone|flatbread/],
  ['nachos', /nacho|chilaquil|totopo/],
  ['taco', /\btacos?\b|taquito|quesadilla|tostada|fajita|enchilada|tamal|pupusa/],
  ['gyro', /\bgyros?\b|shawarma|souvlaki|doner|falafel|\bpita\b/],
  ['empanada', /empanad|samosa|dumpling|gyoza|pierogi|potsticker|arepa|patty\b|patties/],
  ['sushi', /sushi|sashimi|nigiri|\bmaki\b|california roll|onigiri/],
  ['bibimbap', /bibimbap|poke|bulgogi/],
  ['ramen', /ramen|\bpho\b|\budon\b|noodle soup|sopa de fideos|laksa/],
  ['padthai', /pad thai|lo mein|chow mein|noodle|fideo|\bsoba\b/],
  ['mac', /(?<!big )\bmac\b|mac and cheese|mac n cheese|mac & cheese|macarr/],
  ['pasta', /pasta|spaghetti|espagueti|lasagn|lasan|penne|fettuccine|ravioli|gnocchi|carbonara|bolognese|bolonesa|alfredo/],
  ['takeout', /orange chicken|pollo a la naranja|kung pao|general tso|sweet and sour|sesame chicken/],
  ['curry', /curry|butter chicken|pollo a la mantequilla|masala|tikka|korma|vindaloo|\bdal\b|biryani|chana/],
  ['burger', /burger|big mac|whopper|hamburgues|slider/],
  ['wrap', /(?<!tazon de |bowl de )burrito(?! bowl)|\bwraps?\b|\brollo\b|spring roll|hot dog|perrito caliente/],
  ['sub', /sandwich|\bsub\b|hoagie|panini|\bblt\b|\btorta\b|\bmelt\b|bocadillo/],
  ['salad', /\bsalad\b|\bensalada\b/],
  ['fries', /\bfries\b|papas (?:fritas|a la francesa)|\bwedges\b|\bgajos\b/],
  ['soup', /soup|\bsopa\b|stew|\bguiso|estofado|\bchili\b(?! lime)|\bcaldo\b|broth|pozole|bisque|chowder|lentej|gumbo/],
  ['shake', /shake|smoothie|batido|licuado|malteada/],
  ['cheese', /picnic/],
  ['egg', /egg muffin|muffins? de huevo|egg bites?\b/],
  ['coffee', /(?:cinnamon|golden) milk|leche (?:tibia|dorada)/],
  ['carrot', /baked potato|jacket potato|\bpapas? rellena/],
  ['pancakes', /pancake|hotcake|panqueque|waffle|wafle|french toast|pan frances|crepe/],
  ['yogurt', /bran flakes|hojuelas de salvado|oatmeal|\bavena\b|\boats\b|porridge|yogurt|yogur|parfait|cereal|granola|\bchia\b|cottage|requeson/],
  ['cake', /\bcake|pastel|\btarta\b|cheesecake|brownie|cupcake|muffin|\bpie\b|\bflan\b|\bpay\b|tiramisu/],
  ['donut', /donut|doughnut|\bdona\b|\bdonas\b|churro/],
  ['cookie', /cookie|galleta|biscuit/],
  ['icecream', /ice cream|\bhelado|nice cream|gelato|sundae|sorbet|frozen yogurt|blizzard/],
  ['chocolate', /chocolate|protein bar|granola bar|\bbarra|\bbar\b|cocoa|cacao/],
  ['rice', /stir fry|stir-fry|salteado|fried rice|arroz frito|risotto|paella|rice bowl|jambalaya/],
  ['egg', /breakfast for dinner|desayuno para cenar|omelet|frittata|scramble|\beggs?\b|huevo|quiche|shakshuka|tortilla espanola/],
  ['skewer', /skewer|kebab|kofta|kefta|kabob|brocheta|satay|\bbbq\b|barbecue|asado|\bribs?\b|costilla/],
  ['salad', /salad|ensalada|\bbowl\b|tazon|slaw/],
  ['fries', /fries|papas fritas|tater|nugget/],
  ['chips', /\bchips\b|crisps|pretzel|popcorn|palomitas|cracker/],
  ['coffee', /coffee|\bcafe\b|latte|cappuccino|espresso|mocha|cold brew|\btea\b|matcha/],
  ['toast', /toast|\btostad|bagel|\bbread\b|\bpan (?:de|integral|tostado)\b|croissant/],
];

/** What it's made of, when the name is only its ingredients. */
const INGREDIENTS: readonly Rule[] = [
  ['steak', /steak|bistec|\bbeef\b|carne|\bres\b|brisket|\bpork\b|cerdo|\blamb\b|cordero|lomo|meatball|albondiga|sausage|salchicha|bacon|tocino|\bham\b|jamon/],
  ['fish', /salmon|\btuna\b|\batun\b|\bcod\b|bacalao|shrimp|camaron|prawn|\bfish\b|pescado|tilapia|trout|trucha|sardin|seafood|marisco|halibut|crab|cangrejo/],
  ['drumstick', /chicken|\bpollo\b|turkey|\bpavo\b|\bwings?\b|alitas|\bduck\b|\bpato\b/],
  ['cheese', /cheese|queso|mozzarella|cheddar|paneer/],
  ['banana', /banana|platano/],
  ['pineapple', /pineapple|\bpina\b|mango|papaya/],
  ['peanut', /peanut|cacahuate|almond|almendra|\bnuts?\b|nueces|\bnuez\b|cashew|pistach|hummus/],
  ['pod', /edamame|green beans|ejotes|snap peas|\bpeas\b|chicharos/],
  ['rice', /\brice\b|\barroz\b|quinoa|tofu|tempeh|\bbeans?\b|frijol|couscous/],
  ['apple', /apple|manzana|\bpear\b|\bpera\b|peach|durazno|berry|berries|fresa|orange|naranja|grape|\buvas?\b|fruit|fruta|melon|kiwi|cherr(?!y tomato)/],
  ['carrot', /carrot|zanahoria|broccoli|brocoli|vegetable|verdura|spinach|espinaca|potato|\bpapas?\b|camote|avocado|aguacate|tomato|tomate|cucumber|pepino|pepper|corn\b/],
  ['drink', /\bwater\b|\bagua\b|juice|\bjugo\b|soda|\bcoke\b|\bcola\b|refresco|\bmilk\b|\bleche\b|\bbeer\b|cerveza|\bwine\b|\bvino\b|lemonade/],
];

const plain = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '');

const find = (rules: readonly Rule[], text: string) => rules.find(([, words]) => words.test(text))?.[0] ?? null;

export function foodArtFor(name: string): FoodArtName {
  const all = plain(name);
  // "Steak with sweet potato and green beans": the food is what comes before "with".
  // "Strawberry, spinach and mozzarella salad": a list of what's in it, with the dish at the end.
  if (/,.*\b(?:mozzarella|feta|beans?|eggs?|quinoa) salad$/.test(all)) return 'salad';
  const head = all.split(/ with | con | over | on | sobre |,|\(/)[0];
  return find(DISHES, head) ?? find(INGREDIENTS, head) ?? find(DISHES, all) ?? find(INGREDIENTS, all) ?? 'plate';
}

/** Craving Flip's built-in cravings. */
const CRAVING_ART: Readonly<Record<string, FoodArtName>> = {
  pizza: 'pizza',
  burger: 'burger',
  fries: 'fries',
  'ice-cream': 'icecream',
  chocolate: 'chocolate',
  cookies: 'cookie',
  chips: 'chips',
  donut: 'donut',
  mac: 'mac',
  'fried-chicken': 'drumstick',
  nachos: 'nachos',
  milkshake: 'shake',
  cake: 'cake',
  pancakes: 'pancakes',
  ramen: 'ramen',
  'orange-chicken': 'takeout',
  curry: 'curry',
  empanadas: 'empanada',
  'pad-thai': 'padthai',
  gyro: 'gyro',
};

export function cravingArt(key: string): FoodArtName {
  return CRAVING_ART[key] ?? 'plate';
}

/** Eating out's kinds of places. */
export const CUISINE_ART: Readonly<Record<CuisineKey, FoodArtName>> = {
  mexican: 'taco',
  burgers: 'burger',
  pizza: 'pizza',
  japanese: 'sushi',
  chinese: 'takeout',
  indian: 'curry',
  thai: 'padthai',
  korean: 'bibimbap',
  vietnamese: 'ramen',
  caribbean: 'pineapple',
  latin: 'empanada',
  italian: 'pasta',
  steakhouse: 'steak',
  breakfast: 'egg',
  mediterranean: 'gyro',
  sandwiches: 'sub',
  chicken: 'drumstick',
  coffee: 'coffee',
  bowls: 'salad',
  bbq: 'skewer',
};

/** One thing on an ingredient list, only when the drawing is truly of it ("3 oz cooked chicken"). */
const ONE_THING: readonly Rule[] = [
  ['drumstick', /\b(?:chicken|turkey|pollo|pavo)\b(?! (?:broth|stock|sausage))/],
  ['fish', /\b(?:salmon|tuna|cod|tilapia|fish|shrimp|atun|bacalao|pescado|camaron(?:es)?)\b(?! sauce)/],
  ['steak', /\b(?:beef|steak|res|bistec)\b(?! (?:broth|stock))/],
  ['egg', /\b(?:eggs?|egg whites?|huevos?|claras?)\b(?! noodles)/],
  ['yogurt', /\b(?:yogurt|yogur|skyr|cottage|requeson)\b/],
  ['cheese', /\b(?:cheese|cheddar|mozzarella|feta|parmesan|queso|parmesano|panela)\b/],
  ['peanut', /\b(?:peanuts?|cacahuates?)\b/],
  ['banana', /\b(?:bananas?|platanos?)\b/],
  ['pineapple', /\b(?:pineapple|pina)\b/],
  ['apple', /\b(?:apples?|manzanas?)\b(?! (?:cider|vinegar))/],
  ['pod', /\b(?:edamame|peas|chicharos)\b/],
  ['carrot', /\b(?:carrots?|zanahorias?)\b/],
  ['chocolate', /\b(?:chocolate|cocoa|cacao|cocoa powder)\b/],
  ['rice', /\b(?:rice|arroz)\b(?! (?:vinegar|paper|noodles|wine))/],
  ['pasta', /\b(?:pasta|spaghetti|macaroni|penne|espagueti|macarrones)\b(?! de )/],
  ['toast', /\b(?:bread|toast|pan (?:integral|tostado|de caja))\b/],
];

/** The drawing of an ingredient, or null when there isn't one that's truly of it (a spice, a sauce). */
export function ingredientArt(line: string): FoodArtName | null {
  const all = plain(line);
  if (/\b(?:vinegar|vinagre|leche de|caldo|milk|sauce|salsa|seasoning|sazonador|aceite|oil|extract|extracto)\b/.test(all)) return null;
  return find(ONE_THING, all);
}

/** What goes in, each drawing once, without the one that's the dish itself. */
export function drawnIngredients(lines: readonly string[], dish: FoodArtName | null): FoodArtName[] {
  const drawn = lines.map(ingredientArt).filter((name): name is FoodArtName => name !== null && name !== dish);
  return [...new Set(drawn)];
}
