// Her gentle week: the food for a few days as one short list. Four plates a day
// ask for olive oil ten times and a cucumber in quarters; a list for the store
// says it once, in amounts a store sells: "3 tbsp olive oil", "1 cucumber",
// "1 lb chicken breast". Works in both languages. A line it can't read stays the
// way it was written, once.

import type { ContentLanguage } from './contentLanguage.ts';
import { inKitchen, kitchenNumber, MANY, type Unit, UNIT_WORD } from './dinnerAmounts.ts';

const AMOUNT = String.raw`(?:(\d+) )?(\d+(?:\.\d+)?(?:\/\d+)?)`;
const LINE: Record<ContentLanguage, RegExp> = {
  en: new RegExp(`^${AMOUNT} (?:(oz|lb|cups?|tbsp|tsp) )?(.+)$`),
  es: new RegExp(`^${AMOUNT} (?:(oz|lb|tazas?|cdas?|cdtas?) )?(.+)$`),
};

/** Everything measured with a spoon or a cup adds up in teaspoons, everything weighed in ounces. */
const SMALL: Record<string, { n: number; in: 'tsp' | 'oz' }> = {
  oz: { n: 1, in: 'oz' },
  lb: { n: 16, in: 'oz' },
  ...Object.fromEntries((['cup', 'cups', 'taza', 'tazas'] as const).map((w) => [w, { n: 48, in: 'tsp' }])),
  ...Object.fromEntries((['tbsp', 'cda', 'cdas'] as const).map((w) => [w, { n: 3, in: 'tsp' }])),
  ...Object.fromEntries((['tsp', 'cdta', 'cdtas'] as const).map((w) => [w, { n: 1, in: 'tsp' }])),
};

/** How it's cut is for the kitchen. Turkey is bought in slices. */
const CUT: Record<ContentLanguage, RegExp> = {
  en: /,.*$/,
  es: /(?:,.*| ya descongelad[oa]s?| en (?:cubitos|cubos|gajos|rodajas|tiras|tiritas|trozos|bastones|mitades)| picad[oa]s?| machacad[oa]s?| enjuagad[oa]s?| escurrid[oa]s?|(?<=aguacate|manzana|cheddar) en rebanadas)+$/,
};
/** One food under two names: toast is bread, and a boiled egg is an egg. */
const SAME: Record<ContentLanguage, readonly (readonly [RegExp, string])[]> = {
  en: [
    [/\bwhole-grain toast$/, 'whole-grain bread'],
    [/^hard-boiled eggs$/, 'eggs'],
    [/^(?:\(\d+ g\) )?nonfat Greek yogurt$/, 'Greek yogurt'],
    [/^low-fat cottage cheese$/, 'cottage cheese'],
    [/^chopped (kale|walnuts)$/, '$1'],
  ],
  es: [
    [/ pan integral tostado$/, ' pan integral'],
    [/^huevos duros$/, 'huevos'],
    [/^(?:\(\d+ g\) )?de yogur griego sin grasa$/, 'de yogur griego'],
    [/^de queso cottage bajo en grasa$/, 'de queso cottage'],
  ],
};
/** Nobody shops for these. */
const AT_HOME: Record<ContentLanguage, RegExp> = { en: /\b(?:water|ice)$/i, es: /\b(?:agua|hielo)$/i };

/** Counted things the dinner amounts never needed, one and many. */
const MORE_MANY: Record<ContentLanguage, Readonly<Record<string, string>>> = {
  en: {
    apple: 'apples',
    arepa: 'arepas',
    banana: 'bananas',
    carrot: 'carrots',
    'can (3.75 oz) sardines in olive oil': 'cans (3.75 oz each) sardines in olive oil',
    'can (5 oz) pink salmon with bones': 'cans (5 oz each) pink salmon with bones',
    'small can (3 oz) tuna': 'small cans (3 oz each) tuna',
    'dried apricots': 'dried apricots',
    'green plantain': 'green plantains',
    'large potato': 'large potatoes',
    'Medjool dates': 'Medjool dates',
    potato: 'potatoes',
    'rice cakes': 'rice cakes',
    'scoop (30 g) pea protein': 'scoops (30 g each) pea protein',
    'scoop (30 g) whey protein': 'scoops (30 g each) whey protein',
    'slice whole-grain bread': 'slices whole-grain bread',
    'string cheese': 'string cheeses',
    'sweet potato': 'sweet potatoes',
    tomato: 'tomatoes',
    'turkey sausage links': 'turkey sausage links',
    'whole-grain crackers': 'whole-grain crackers',
    'whole-wheat bagel thin': 'whole-wheat bagel thins',
  },
  es: {
    manzana: 'manzanas',
    arepa: 'arepas',
    plátano: 'plátanos',
    zanahoria: 'zanahorias',
    'lata (3.75 oz) de sardinas en aceite de oliva': 'latas (3.75 oz cada una) de sardinas en aceite de oliva',
    'lata (5 oz) de salmón rosado con espinas': 'latas (5 oz cada una) de salmón rosado con espinas',
    'lata chica (3 oz) de atún': 'latas chicas (3 oz cada una) de atún',
    'chabacanos secos': 'chabacanos secos',
    'plátano macho verde': 'plátanos machos verdes',
    'papa grande': 'papas grandes',
    'dátiles Medjool': 'dátiles Medjool',
    papa: 'papas',
    'galletas de arroz': 'galletas de arroz',
    'medida (30 g) de proteína de chícharo': 'medidas (30 g cada una) de proteína de chícharo',
    'medida (30 g) de proteína whey': 'medidas (30 g cada una) de proteína whey',
    'rebanada de pan integral': 'rebanadas de pan integral',
    'queso de hebra': 'quesos de hebra',
    camote: 'camotes',
    tomate: 'tomates',
    'salchichas de pavo': 'salchichas de pavo',
    'galletas saladas integrales': 'galletas saladas integrales',
    'bagel delgado integral': 'bagels delgados integrales',
  },
};

const plain = (text: string, language: ContentLanguage): string => {
  const cut = text.replace(CUT[language], '');
  return SAME[language].reduce((t, [from, to]) => t.replace(from, to), cut);
};

/** One and many, without the cutting: "onion" and "onions". Both sides are known, so "1 egg" and "3 eggs" are the same thing. */
function names(language: ContentLanguage): Map<string, { one: string; many: string }> {
  const all = new Map<string, { one: string; many: string }>();
  const pairs = [...Object.entries(MANY[language]), ...Object.entries(MORE_MANY[language])].map(([one, many]) => [plain(one, language), plain(many, language)] as const);
  for (const [one, many] of pairs) if (one !== many) for (const word of [one, many]) all.set(word, { one, many });
  for (const [word, many] of pairs) if (!all.has(word)) all.set(word, { one: many, many });
  return all;
}
const NAMES: Record<ContentLanguage, Map<string, { one: string; many: string }>> = { en: names('en'), es: names('es') };

/** "Sliced cucumber", as much as she likes: on a list for the store that's a cucumber. */
const CUT_ONLY: Record<ContentLanguage, RegExp> = { en: /^(?:sliced|shredded|chopped|diced) (.+)$/i, es: /^(.+?) (?:en rodajas|en rebanadas|en cubitos|picad[oa]|rallad[oa])$/i };

const HANDFUL: Record<ContentLanguage, RegExp> = { en: /^handfuls? (spinach)$/, es: /^puñados? (de espinaca)$/ };
const CUP_TSP = 48;
/** No amount given, so about a quarter of one. */
const SOME = 1 / 4;

function amountOf(whole: string | undefined, part: string): number {
  const [top, bottom] = part.split('/').map(Number);
  return Number(whole ?? 0) + (bottom ? top! / bottom : top!);
}

const TSP_IN: readonly (readonly [Unit, number])[] = [['cup', 48], ['tbsp', 3], ['tsp', 1]];

/** In the biggest measure it fills: 10 teaspoons of oil are 3 1/2 tablespoons. */
function said(n: number, kind: 'tsp' | 'oz', what: string, language: ContentLanguage): string {
  const [unit, each] = kind === 'oz' ? (['oz', 1] as const) : (TSP_IN.find(([u, size]) => n >= size * (u === 'cup' ? 1 / 4 : 1) - 1e-9) ?? TSP_IN[2]!);
  const amount = inKitchen(n / each, unit);
  return `${kitchenNumber(amount.n)} ${UNIT_WORD[language][amount.unit][amount.n > 1 ? 1 : 0]} ${what}`;
}

/** Everything these lines ask for, each thing once, in the order it first comes up. */
export function oneList(lines: readonly string[], language: ContentLanguage): string[] {
  const things = new Map<string, { n: number; kind: 'tsp' | 'oz' | 'count' | 'as-is'; what: string }>();
  const add = (key: string, thing: { n: number; kind: 'tsp' | 'oz' | 'count' | 'as-is'; what: string }) => {
    const known = things.get(key);
    if (known) known.n += thing.n;
    else things.set(key, thing);
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || AT_HOME[language].test(line)) continue;
    const m = LINE[language].exec(line);
    if (!m) {
      const food = CUT_ONLY[language].exec(line)?.[1];
      const known = food ? NAMES[language].get(food.toLowerCase()) : undefined;
      // Part of a whole one: next to "1/2 cucumber" it's still one cucumber.
      if (known) {
        add(`count|${known.many}`, { n: SOME, kind: 'count', what: known.many });
        continue;
      }
      add(`as-is|${line.toLowerCase()}`, { n: 1, kind: 'as-is', what: line });
      continue;
    }
    const [, whole, part, unit, rest] = m;
    const n = amountOf(whole, part!);
    const what = plain(rest!, language);
    if (unit) {
      const small = SMALL[unit]!;
      add(`${small.in}|${what}`, { n: n * small.n, kind: small.in, what });
      continue;
    }
    const thing = what.replace(/^de /, '');
    const handful = HANDFUL[language].exec(thing);
    if (handful) {
      add(`tsp|${handful[1]}`, { n: n * CUP_TSP, kind: 'tsp', what: handful[1]! });
      continue;
    }
    const name = NAMES[language].get(thing);
    // Something of her own ("2 pupusas"): the same words are the same thing, and nothing is guessed about more of it.
    if (name) add(`count|${name.many}`, { n, kind: 'count', what: name.many });
    else add(`as-is|${line.toLowerCase()}`, { n: 1, kind: 'as-is', what: line });
  }
  return [...things.values()].map(({ n, kind, what }) => {
    if (kind === 'as-is') return what;
    if (kind !== 'count') return said(n, kind, what, language);
    // Whole things: nobody buys a quarter of a cucumber.
    const count = Math.ceil(n - 1e-9);
    const name = NAMES[language].get(what)!;
    return `${count} ${count === 1 ? name.one : name.many}`;
  });
}
