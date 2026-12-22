// A typed craving the AI couldn't flip just now: the built-in cravings that come
// closest, ready at once. The same kind of food first (a brownie is near cake, a
// burrito near nachos), then whatever they'd see first on the tiles.

import type { FoodArtName } from '@/art/foodArt.ts';
import { cravingArt, foodArtFor } from '@/art/foodArtFor.ts';

import type { LibraryCraving } from '@core/flips.ts';

const SWEET = ['chocolate', 'cookies', 'ice-cream', 'cake', 'donut'];
const CRUNCHY = ['chips', 'nachos', 'fries'];
const NOODLES = ['ramen', 'pad-thai', 'mac'];
const IN_THE_HAND = ['burger', 'gyro', 'empanadas', 'pizza'];
const CRISPY_CHICKEN = ['fried-chicken', 'orange-chicken', 'burger'];
const SAUCY = ['curry', 'orange-chicken', 'pad-thai'];

/** The nearest cravings to each kind of food, closest first. */
const NEAR: Partial<Record<FoodArtName, readonly string[]>> = {
  taco: ['nachos', 'empanadas', 'burger'],
  wrap: ['gyro', 'nachos', 'burger'],
  sub: IN_THE_HAND,
  toast: ['pancakes', 'gyro', 'pizza'],
  burger: IN_THE_HAND,
  gyro: IN_THE_HAND,
  empanada: IN_THE_HAND,
  pizza: ['pizza', 'mac', 'empanadas'],
  pasta: ['mac', 'pizza', 'pad-thai'],
  mac: ['mac', 'pizza', 'nachos'],
  cheese: ['mac', 'pizza', 'nachos'],
  ramen: NOODLES,
  padthai: NOODLES,
  soup: ['ramen', 'curry', 'mac'],
  curry: SAUCY,
  takeout: ['orange-chicken', 'pad-thai', 'curry'],
  rice: SAUCY,
  sushi: ['ramen', 'orange-chicken', 'pad-thai'],
  bibimbap: ['ramen', 'orange-chicken', 'curry'],
  drumstick: CRISPY_CHICKEN,
  steak: ['burger', 'gyro', 'fried-chicken'],
  skewer: ['gyro', 'burger', 'fried-chicken'],
  fish: ['pad-thai', 'curry', 'gyro'],
  egg: ['pancakes', 'mac', 'burger'],
  fries: ['fries', 'chips', 'nachos'],
  chips: CRUNCHY,
  nachos: CRUNCHY,
  peanut: ['chips', 'chocolate', 'cookies'],
  cake: ['cake', 'chocolate', 'cookies'],
  cookie: ['cookies', 'chocolate', 'cake'],
  donut: ['donut', 'pancakes', 'cake'],
  chocolate: SWEET,
  pancakes: ['pancakes', 'donut', 'cake'],
  icecream: ['ice-cream', 'milkshake', 'chocolate'],
  shake: ['milkshake', 'ice-cream', 'chocolate'],
  coffee: ['milkshake', 'donut', 'cookies'],
  drink: ['milkshake', 'ice-cream', 'chips'],
  yogurt: ['ice-cream', 'milkshake', 'pancakes'],
  apple: ['ice-cream', 'milkshake', 'cake'],
  banana: ['milkshake', 'pancakes', 'ice-cream'],
  pineapple: ['ice-cream', 'milkshake', 'cake'],
};

const SWEET_WORDS = /sweet|candy|cand(?:y|ies)|gumm|caramel|toffee|fudge|marshmallow|pudding|dessert|sugar|honey|syrup|dulce|caramelo|gomita|postre|malvavisco|azucar|miel|chocolat|churro|cajeta|arroz con leche|sticky rice/;
const CRUNCHY_WORDS = /crunch|salty|crisp|snack|crujiente|salado|botana|antojito/;

const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Up to `count` cravings near what they typed. `cravings` are the ones on the tiles, in their order. */
export function closestCravings(typed: string, cravings: readonly LibraryCraving[], count = 3): LibraryCraving[] {
  const text = plain(typed);
  const art = foodArtFor(typed);
  const near = SWEET_WORDS.test(text) ? SWEET : (NEAR[art] ?? (CRUNCHY_WORDS.test(text) ? CRUNCHY : []));
  const ranked = [
    ...cravings.filter((c) => cravingArt(c.key) === art),
    ...near.flatMap((key) => cravings.find((c) => c.key === key) ?? []),
    ...cravings,
  ];
  return [...new Set(ranked)].slice(0, count);
}
