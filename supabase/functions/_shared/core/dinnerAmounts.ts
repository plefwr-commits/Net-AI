// Dinner is handled: a recipe's amounts for everyone at the table. The built-in
// recipes are written for one plate ("5 oz chicken breast", "1/2 onion, diced"),
// so each line is multiplied and then said the way a kitchen says it: 20 oz is
// 1 1/4 lb, 4 tbsp is 1/4 cup, 7 1/2 eggs are 8. Lines with no amount ("Shredded
// lettuce") stay as they are, and so does anything this can't read.

import type { ContentLanguage } from './contentLanguage.ts';

export type Unit = 'oz' | 'cup' | 'tbsp' | 'tsp';

const NUMBER = String.raw`(\d+(?:\.\d+)?(?:\/\d+)?)`;
const LINE: Record<ContentLanguage, RegExp> = {
  en: new RegExp(`^${NUMBER} (?:(oz|cups?|tbsp|tsp) )?(.+)$`),
  es: new RegExp(`^${NUMBER} (?:(oz|tazas?|cdas?|cdtas?) )?(.+)$`),
};

const UNIT: Record<string, Unit> = { oz: 'oz', cup: 'cup', cups: 'cup', tbsp: 'tbsp', tsp: 'tsp', taza: 'cup', tazas: 'cup', cda: 'tbsp', cdas: 'tbsp', cdta: 'tsp', cdtas: 'tsp' };

/** Things that are counted, and how more than one is said. */
export const MANY: Record<ContentLanguage, Readonly<Record<string, string>>> = {
  en: {
    'red onion, diced': 'red onions, diced',
    'onion, diced': 'onions, diced',
    'onion, sliced': 'onions, sliced',
    'bell pepper, diced': 'bell peppers, diced',
    'bell pepper, sliced': 'bell peppers, sliced',
    lemon: 'lemons',
    lime: 'limes',
    limes: 'limes',
    avocado: 'avocados',
    'avocado, sliced': 'avocados, sliced',
    'cucumber, sliced': 'cucumbers, sliced',
    'cucumber, cut into sticks': 'cucumbers, cut into sticks',
    'carrot, cut into matchsticks': 'carrots, cut into matchsticks',
    'carrot, sliced': 'carrots, sliced',
    'potato, cut into wedges': 'potatoes, cut into wedges',
    'large sweet potato': 'large sweet potatoes',
    'stalk celery, diced': 'stalks celery, diced',
    'stalk celery, sliced': 'stalks celery, sliced',
    'green onions, sliced': 'green onions, sliced',
    'whole-wheat wrap': 'whole-wheat wraps',
    'whole-wheat pita': 'whole-wheat pitas',
    'large whole-wheat tortilla': 'large whole-wheat tortillas',
    naan: 'naan',
    'corn tortillas': 'corn tortillas',
    tostadas: 'tostadas',
    'slices whole-grain bread': 'slices whole-grain bread',
    egg: 'eggs',
    eggs: 'eggs',
    'hard-boiled eggs': 'hard-boiled eggs',
    'can (5 oz) tuna, drained': 'cans (5 oz each) tuna, drained',
    'handful spinach': 'handfuls spinach',
    'handful cilantro': 'handfuls cilantro',
    'clove garlic': 'cloves garlic',
    'cloves garlic': 'cloves garlic',
    'cloves garlic, smashed': 'cloves garlic, smashed',
    'bay leaf': 'bay leaves',
    jalapeno: 'jalapenos',
    'head butter lettuce': 'heads butter lettuce',
  },
  es: {
    'cebolla morada picada': 'cebollas moradas picadas',
    'cebolla picada': 'cebollas picadas',
    'cebolla en rodajas': 'cebollas en rodajas',
    'pimiento picado': 'pimientos picados',
    'pimiento en tiras': 'pimientos en tiras',
    'limón amarillo': 'limones amarillos',
    'limón verde': 'limones verdes',
    'limones verdes': 'limones verdes',
    aguacate: 'aguacates',
    'aguacate en rebanadas': 'aguacates en rebanadas',
    'pepino en rodajas': 'pepinos en rodajas',
    'pepino en bastones': 'pepinos en bastones',
    'zanahoria en tiritas': 'zanahorias en tiritas',
    'zanahoria en rodajas': 'zanahorias en rodajas',
    'papa en gajos': 'papas en gajos',
    'camote grande': 'camotes grandes',
    'tallo de apio picado': 'tallos de apio picados',
    'tallo de apio en rodajas': 'tallos de apio en rodajas',
    'cebollines en rodajas': 'cebollines en rodajas',
    'tortilla integral para wrap': 'tortillas integrales para wrap',
    'pan pita integral': 'panes pita integrales',
    'tortilla de harina integral grande': 'tortillas de harina integral grandes',
    naan: 'naan',
    'tortillas de maíz': 'tortillas de maíz',
    tostadas: 'tostadas',
    'rebanadas de pan integral': 'rebanadas de pan integral',
    huevo: 'huevos',
    huevos: 'huevos',
    'huevos duros': 'huevos duros',
    'lata (5 oz) de atún escurrido': 'latas (5 oz cada una) de atún escurrido',
    'puñado de espinaca': 'puñados de espinaca',
    'puñado de cilantro': 'puñados de cilantro',
    'diente de ajo': 'dientes de ajo',
    'dientes de ajo': 'dientes de ajo',
    'dientes de ajo machacados': 'dientes de ajo machacados',
    'hoja de laurel': 'hojas de laurel',
    'chile jalapeño': 'chiles jalapeños',
    'lechuga francesa': 'lechugas francesas',
  },
};

/** One of these goes further than one plate: how many plates each covers. */
const PLATES_EACH: Readonly<Record<string, number>> = {
  'bay leaf': 4,
  'hoja de laurel': 4,
  jalapeno: 2,
  'chile jalapeño': 2,
  'head butter lettuce': 2,
  'lechuga francesa': 2,
};

const FRACTIONS: readonly [number, string][] = [
  [0, ''],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [1, ''],
];
const HALVES = FRACTIONS.filter(([f]) => f === 0 || f === 0.5 || f === 1);

/** To the nearest measure a kitchen has: quarters and thirds, or halves for bigger amounts. Never nothing. */
function measure(n: number, by: readonly (readonly [number, string])[] = FRACTIONS): number {
  const whole = Math.floor(n + 1e-9);
  const part = n - whole;
  const [nearest] = by.reduce((best, f) => (Math.abs(f[0] - part) < Math.abs(best[0] - part) - 1e-9 ? f : best));
  return Math.max(whole + nearest, by === HALVES ? 1 / 2 : 1 / 4);
}

const half = (n: number) => Math.max(Math.floor(n * 2 + 0.5 + 1e-9) / 2, 1 / 2);

/** 1.25 as "1 1/4". */
export function kitchenNumber(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const part = FRACTIONS.find(([f]) => Math.abs(f - (n - whole)) < 0.02)?.[1] ?? '';
  if (whole === 0) return part;
  return part ? `${whole} ${part}` : String(whole);
}

function read(text: string): number {
  const [top, bottom] = text.split('/').map(Number);
  return bottom ? top / bottom : top;
}

const LB_FROM_OZ = 14;

/** An amount in the unit it's said in once it's this big. */
export function inKitchen(n: number, unit: Unit): { n: number; unit: Unit | 'lb' } {
  if (unit === 'oz') {
    if (n >= LB_FROM_OZ) return { n: Math.floor((n / 16) * 4 + 0.5) / 4, unit: 'lb' };
    return { n: n < 4 ? half(n) : Math.round(n), unit };
  }
  if (unit === 'tsp') return n >= 3 ? inKitchen(n / 3, 'tbsp') : { n: half(n), unit };
  if (unit === 'tbsp') return half(n) >= 4 ? inKitchen(n / 16, 'cup') : { n: half(n), unit };
  return { n: n < 3 ? measure(n) : measure(n, HALVES), unit };
}

export const UNIT_WORD: Record<ContentLanguage, Record<Unit | 'lb', readonly [one: string, many: string]>> = {
  en: { oz: ['oz', 'oz'], lb: ['lb', 'lb'], cup: ['cup', 'cups'], tbsp: ['tbsp', 'tbsp'], tsp: ['tsp', 'tsp'] },
  es: { oz: ['oz', 'oz'], lb: ['lb', 'lb'], cup: ['taza', 'tazas'], tbsp: ['cda', 'cdas'], tsp: ['cdta', 'cdtas'] },
};

/** Whether a line starts with an amount this can multiply. */
export function canSize(line: string, language: ContentLanguage): boolean {
  const m = LINE[language].exec(line);
  return m !== null && (m[2] !== undefined || m[3].replace(/^de /, '') in MANY[language]);
}

/** One line of a recipe for `plates` plates (2.5 is two grown-ups and a child). */
export function sizedLine(line: string, plates: number, language: ContentLanguage): string {
  const m = plates > 1 ? LINE[language].exec(line) : null;
  if (!m) return line;
  const base = read(m[1]);
  const [, , unit, rest] = m;
  if (unit) {
    const amount = inKitchen(base * plates, UNIT[unit]);
    return `${kitchenNumber(amount.n)} ${UNIT_WORD[language][amount.unit][amount.n > 1 ? 1 : 0]} ${rest}`;
  }
  const thing = rest.replace(/^de /, '');
  const many = MANY[language][thing];
  if (many === undefined) return line;
  // Whole things round up (nobody buys 7 1/2 eggs); an onion or a lemon can be halved.
  const n = PLATES_EACH[thing] ? Math.ceil((base * plates) / PLATES_EACH[thing]) : Number.isInteger(base) ? Math.ceil(base * plates - 1e-9) : half(base * plates);
  return `${kitchenNumber(n)} ${n > 1 ? many : thing}`;
}
