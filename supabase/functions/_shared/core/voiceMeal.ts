// Talk to log (Stage 34): what someone said they ate, split into foods with an
// amount each, and the food list's portion that matches that amount.
//
// Shared and pure. The voice-log Edge Function cleans what the phone sends with
// it, and the phone uses the splitter in two places: to light up each food as it
// is heard, and to look foods up in the food list when Claude can't answer (no
// key, past the limit, offline). The food list never runs out.
//
// Stage 53: it reads Spanish too ("dos tacos de pollo y una taza de arroz",
// "desayuné huevos con chorizo"), with Spanish numbers, measures and fillers.

export const VOICE_MAX_CHARS = 400;
export const VOICE_MAX_ITEMS = 8;

/** Servings snap to quarters, and stay inside what a meal row can hold. */
export const VOICE_MIN_SERVINGS = 0.25;
export const VOICE_MAX_SERVINGS = 20;

export type SpokenUnit =
  | 'cup'
  | 'tbsp'
  | 'tsp'
  | 'oz'
  | 'g'
  | 'lb'
  | 'ml'
  | 'slice'
  | 'piece'
  | 'bowl'
  | 'glass'
  | 'can'
  | 'scoop'
  | 'serving'
  | 'handful'
  | 'plate'
  | 'bottle'
  | 'bar'
  | 'stick'
  | 'strip';

export type SpokenSize = 'small' | 'medium' | 'large';

export interface SpokenFood {
  /** This food's words as said, tidied ("2 large eggs"). */
  said: string;
  /** What to look up in the food list ("egg"). */
  query: string;
  /** How many, when said ("2", "half a", "a couple of"). */
  quantity: number | null;
  unit: SpokenUnit | null;
  size: SpokenSize | null;
}

/** What the phone sends: one line of plain text, or null when there's nothing to read. */
export function cleanTranscript(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, VOICE_MAX_CHARS).trim();
  return (text.match(/\p{L}/gu)?.length ?? 0) >= 2 ? text : null;
}

// ---------- Splitting ----------

/** Dishes whose name has "and" in it stay one food. */
const KEEP_TOGETHER = [
  'mac and cheese',
  'macaroni and cheese',
  'peanut butter and jelly',
  'pb and j',
  'rice and beans',
  'beans and rice',
  'chips and salsa',
  'fish and chips',
  'biscuits and gravy',
  'half and half',
  'sweet and sour',
  'chicken and waffles',
  'chicken and dumplings',
  'cookies and cream',
  'spaghetti and meatballs',
  'surf and turf',
  // Spanish dishes with "con" or "y" in the name.
  'arroz con pollo',
  'arroz con leche',
  'arroz con frijoles',
  'arroz con gandules',
  'arroz con habichuelas',
  'cafe con leche',
  'café con leche',
  'chile con carne',
  'chili con carne',
  'pan con queso',
  'moros y cristianos',
  'huevos con chorizo',
  'chilaquiles verdes con pollo',
  'chilaquiles rojos con huevo',
  'chilaquiles con pollo',
  'chilaquiles con huevo',
  'pollo con mole',
  'huevos con jamón',
  'huevos con jamon',
];
/** Stands in for the spaces inside a kept-together dish until the foods are split: a word character, so "and", "y" and "con" inside it don't split. */
const JOINED = '_';

const SPLIT =
  /\s*(?:,|;|!|¡|\?|¿|\.(?=\s|$)|\band then\b|\balong with\b|\bas well as\b|\bfollowed by\b|\band\b|\bwith\b|\bplus\b|&|\bthen\b|\balso\b|\by luego\b|\by despu[eé]s\b|\bluego\b|\bdespu[eé]s\b|\badem[aá]s de\b|\bjunto con\b|\btambi[eé]n\b|\by\b|\bcon\b|\bm[aá]s\b)\s*/;

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  // Spanish. "Un" and "una" are amounts below, so "un par de" stays a pair.
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  quince: 15,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  cien: 100,
};

/** Amount phrases at the start of a food, longest first. */
const AMOUNT_PHRASES: [RegExp, number | null][] = [
  [/^(?:a |one )?dozen(?: of)?\b/, 12],
  [/^(?:a )?couple(?: of)?\b/, 2],
  [/^(?:a )?pair of\b/, 2],
  [/^(?:a )?few\b/, 3],
  [/^half (?:of )?(?:a|an)\b/, 0.5],
  [/^(?:a )?half(?: of)?\b/, 0.5],
  [/^(?:a )?quarter(?: of)?(?: an?)?\b(?! pounder)/, 0.25],
  [/^(?:a )?hundred\b/, 100],
  [/^double\b/, 2],
  [/^some\b/, null],
  [/^a bit of\b/, null],
  [/^a little\b/, null],
  [/^a lot of\b/, null],
  [/^lots of\b/, null],
  [/^an?\b/, 1],
  // Spanish, longest first.
  [/^media docena(?: de)?\b/, 6],
  [/^(?:una )?docena(?: de)?\b/, 12],
  [/^(?:un )?par de\b/, 2],
  [/^(?:unos|unas) (?:cuantos|cuantas|pocos|pocas)(?: de)?\b/, 3],
  [/^(?:un )?cuarto de\b/, 0.25],
  [/^(?:medio|media)\b/, 0.5],
  [/^(?:un )?poco de\b/, null],
  [/^(?:un )?poquito de\b/, null],
  [/^algo de\b/, null],
  [/^(?:mucho|mucha|muchos|muchas|bastante|bastantes)(?: de)?\b/, null],
  [/^(?:unos|unas)\b/, null],
  [/^(?:un|una|uno)\b/, 1],
];

const UNIT_WORDS: [RegExp, SpokenUnit][] = [
  [/^(?:cups?|mugs?)\b/, 'cup'],
  [/^(?:tablespoons?|tbsps?|tbs)\b/, 'tbsp'],
  [/^(?:teaspoons?|tsps?)\b/, 'tsp'],
  [/^(?:ounces?|oz)\b/, 'oz'],
  [/^(?:grams?|g|gs)\b/, 'g'],
  [/^(?:pounds?|lbs?)\b/, 'lb'],
  [/^(?:milliliters?|millilitres?|ml)\b/, 'ml'],
  [/^slices?\b/, 'slice'],
  [/^(?:pieces?|pcs)\b/, 'piece'],
  [/^bowls?(?:ful)?\b/, 'bowl'],
  [/^glass(?:es)?\b/, 'glass'],
  [/^cans?\b/, 'can'],
  [/^scoops?\b/, 'scoop'],
  [/^servings?\b/, 'serving'],
  [/^handfuls?\b/, 'handful'],
  [/^plates?(?:ful)?\b/, 'plate'],
  [/^bottles?\b/, 'bottle'],
  [/^bars? of\b/, 'bar'],
  [/^sticks?\b/, 'stick'],
  [/^strips?\b/, 'strip'],
  // Spanish.
  [/^tazas?\b/, 'cup'],
  [/^(?:cucharadas?|cdas?)\b/, 'tbsp'],
  [/^(?:cucharaditas?|cdtas?)\b/, 'tsp'],
  [/^onzas?\b/, 'oz'],
  [/^(?:gramos?|gr)\b/, 'g'],
  [/^libras?\b/, 'lb'],
  [/^mililitros?\b/, 'ml'],
  [/^(?:rebanadas?|rodajas?)\b/, 'slice'],
  [/^(?:piezas?|pedazos?|trozos?)\b/, 'piece'],
  [/^(?:taz[oó]n|tazones|platos? hondos?)\b/, 'bowl'],
  [/^vasos?\b/, 'glass'],
  [/^latas?\b/, 'can'],
  [/^medidas?\b/, 'scoop'],
  [/^porci[oó]n(?:es)?\b/, 'serving'],
  [/^pu[ñn]ados?\b/, 'handful'],
  [/^platos?\b/, 'plate'],
  [/^botellas?\b/, 'bottle'],
  [/^barras? de\b/, 'bar'],
  [/^tiras?\b/, 'strip'],
];

const SIZE_WORDS: [RegExp, SpokenSize][] = [
  [/^(?:extra large|extra-large|jumbo|huge|big|large|extra grande|grandes?)\b/, 'large'],
  [/^(?:medium|regular|normal|average|medianos?|medianas?)\b/, 'medium'],
  [/^(?:small|little|mini|chicos?|chicas?|peque[ñn]os?|peque[ñn]as?)\b/, 'small'],
];
/** In Spanish the size comes after the food: "una papa mediana al horno". */
const SIZE_AFTER: [RegExp, SpokenSize][] = [
  [/\s+(?:extra grande|grandes?)(?![\p{L}])/u, 'large'],
  [/\s+(?:medianos?|medianas?)(?![\p{L}])/u, 'medium'],
  [/\s+(?:chicos?|chicas?|peque[ñn]os?|peque[ñn]as?)(?![\p{L}])/u, 'small'],
];

/** Openers and time words that aren't food. */
const LEADING_FILLER = [
  /^(?:so|okay|ok|um+|uh+|er+|well|oh|like|and|then|also|plus|just|basically|i think|i guess)\b\s*/,
  /^(?:i|we)(?:'ve| have)?\s+(?:just\s+)?(?:had|ate|eaten|got|grabbed|drank|drunk|finished|made|cooked)\b\s*/,
  /^(?:i'm|i am|we're|we are)\s+(?:having|eating|drinking)\b\s*/,
  /^(?:for|at)\s+(?:breakfast|brunch|lunch|dinner|supper|dessert|a snack|snack)\b\s*/,
  /^(?:breakfast|brunch|lunch|dinner|supper|dessert|snack) (?:was|is)\b\s*/,
  /^(?:it was|there was|that was)\b\s*/,
  // Spanish.
  /^(?:pues|bueno|este|eh+|o sea|y|luego|tambi[eé]n|adem[aá]s|nada m[aá]s|nom[aá]s|solo|s[oó]lo|creo que|como)\b\s*/,
  /^(?:yo |nosotros )?(?:me |nos )?(?:com[ií]|comimos|desayun[eé]|desayunamos|almorc[eé]|almorzamos|cen[eé]|cenamos|merend[eé]|tom[eé]|tomamos|beb[ií]|bebimos|cocin[eé]|prepar[eé]|hice|prob[eé]|pid[ií]|ped[ií]|agarr[eé]|termin[eé])(?![\p{L}])\s*/u,
  /^(?:estoy|estamos) (?:comiendo|desayunando|almorzando|cenando|tomando|bebiendo)\b\s*/,
  /^(?:de|para|en)\s+(?:el |la )?(?:desayuno|almuerzo|comida|cena|postre|botana|merienda|colaci[oó]n|snack|lunch)\b\s*/,
  /^(?:el desayuno|el almuerzo|la comida|la cena|el postre|la botana) (?:fue|era)\b\s*/,
  /^(?:fue|era|hubo)\b\s*/,
];
const TIME_WORDS =
  /\b(?:this morning|this afternoon|this evening|last night|tonight|today|earlier|just now|for breakfast|for brunch|for lunch|for dinner|for supper|for dessert|for a snack|as a snack|after (?:my |the )?(?:workout|gym|run)|esta ma[ñn]ana|esta tarde|esta noche|anoche|hoy|hace rato|ahorita|en la ma[ñn]ana|en la tarde|en la noche|despu[eé]s (?:del gimnasio|del gym|de entrenar|de correr|del entrenamiento)|nada m[aá]s|nom[aá]s)(?![\p{L}])/gu;

const STOP_WORDS = new Set([
  'of', 'the', 'my', 'some', 'a', 'an', 'fresh', 'homemade', 'yummy', 'delicious', 'nice', 'really', 'very', 'about', 'around', 'like', 'maybe', 'roughly',
  'de', 'del', 'la', 'el', 'los', 'las', 'mi', 'mis', 'su', 'sus', 'casero', 'casera', 'caseros', 'caseras', 'rico', 'rica', 'ricos', 'ricas', 'fresco',
  'fresca', 'aproximadamente', 'como', 'unos', 'unas',
]);

function tidy(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function stripFiller(piece: string): string {
  let out = piece;
  for (let pass = 0; pass < 4; pass += 1) {
    const before = out;
    for (const re of LEADING_FILLER) out = out.replace(re, '');
    if (out === before) break;
  }
  return tidy(out);
}

/** "eggs" finds "Egg, whole"; "berries" and "fries" are already how the list says them. */
export function singular(word: string): string {
  if (word.length <= 3 || /(?:ss|us|is|ies)$/.test(word)) return word;
  if (/oes$/.test(word) || /(?:ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

function readNumber(text: string): { value: number; rest: string } | null {
  const digits = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?/.exec(text);
  if (digits) {
    const top = Number(digits[1]);
    const bottom = digits[2] ? Number(digits[2]) : 1;
    if (bottom > 0 && Number.isFinite(top)) return { value: top / bottom, rest: text.slice(digits[0].length).trim() };
  }
  const word = /^([a-z]+)\b/.exec(text);
  if (word && word[1] in NUMBER_WORDS) return { value: NUMBER_WORDS[word[1]], rest: text.slice(word[0].length).trim() };
  return null;
}

const HALF_NUMBERS: Record<string, number> = { ...NUMBER_WORDS, un: 1, una: 1, uno: 1 };

/** "one and a half", "2 and a half", "dos y medio" and "una taza y media" become one number before "and" and "y" split foods. */
function joinHalves(text: string): string {
  const whole = (n: string) => (/^\d+$/.test(n) ? Number(n) : HALF_NUMBERS[n]);
  return text
    .replace(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+and\s+a\s+half\b/g, (_m, n: string) => String(whole(n) + 0.5))
    .replace(/\b(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+y\s+(?:medio|media)\b/g, (_m, n: string) => String(whole(n) + 0.5))
    .replace(
      /\b(\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(\p{L}+)\s+y\s+(?:medio|media)(?=\s*(?:$|,|\.|de\b))/gu,
      (_m, n: string, unit: string) => `${whole(n) + 0.5} ${unit}`,
    );
}

function readFood(piece: string): SpokenFood | null {
  const said = stripFiller(piece);
  if (!said) return null;
  let rest = said;
  let quantity: number | null = null;
  let unit: SpokenUnit | null = null;
  let size: SpokenSize | null = null;

  // "half and half" is a food, not half of something.
  const dishFirst = KEEP_TOGETHER.some((dish) => rest.startsWith(dish));
  const n = dishFirst ? null : readNumber(rest);
  if (n) {
    quantity = n.value;
    rest = n.rest;
    // "2 dozen", "two hundred grams", "dos docenas": the word after the number multiplies it.
    const times = /^(dozen|hundred|docenas?)(?: of| de)?\b/.exec(rest);
    if (times) {
      quantity *= times[1] === 'hundred' ? 100 : 12;
      rest = rest.slice(times[0].length).trim();
    }
  } else if (!dishFirst) {
    for (const [re, value] of AMOUNT_PHRASES) {
      const m = re.exec(rest);
      if (m) {
        quantity = value;
        rest = rest.slice(m[0].length).trim();
        break;
      }
    }
  }

  // Size can come before or after the unit: "a large bowl of", "a bowl of large".
  for (let pass = 0; pass < 2; pass += 1) {
    for (const [re, value] of SIZE_WORDS) {
      const m = re.exec(rest);
      if (m && size === null) {
        size = value;
        rest = rest.slice(m[0].length).trim();
      }
    }
    if (unit === null) {
      for (const [re, value] of UNIT_WORDS) {
        const m = re.exec(rest);
        if (m) {
          unit = value;
          rest = rest.slice(m[0].length).trim().replace(/^(?:of|de)\b/, '').trim();
          break;
        }
      }
    }
  }

  // "una papa mediana": a size after the food.
  if (size === null) {
    for (const [re, value] of SIZE_AFTER) {
      if (re.test(rest)) {
        size = value;
        rest = rest.replace(re, '');
        break;
      }
    }
  }

  // "a burrito from Chipotle": the food is the burrito.
  rest = rest.replace(/\s+(?:from|at)\s+.*$/, '');
  const words = rest
    .replace(/[^\p{L}\p{N}' -]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w !== '' && !STOP_WORDS.has(w))
    .map(singular);
  const query = tidy(words.join(' ')).slice(0, 60).trim();
  if (!/\p{L}{2}/u.test(query)) return null;
  return { said, query, quantity, unit, size };
}

/** Every food in what was said, in order, at most VOICE_MAX_ITEMS. */
export function splitSpokenFoods(text: string): SpokenFood[] {
  let lower = ` ${text.toLowerCase().replace(/[“”"]/g, ' ').replace(/’/g, "'")} `;
  lower = lower.replace(TIME_WORDS, ' ');
  lower = joinHalves(lower);
  for (const dish of KEEP_TOGETHER) lower = lower.replace(new RegExp(`(?<![\\p{L}])${dish}(?![\\p{L}])`, 'gu'), dish.replace(/ /g, JOINED));
  const foods: SpokenFood[] = [];
  for (const piece of lower.split(SPLIT)) {
    const food = readFood(tidy(piece.replace(new RegExp(JOINED, 'g'), ' ')));
    if (food) foods.push(food);
    if (foods.length === VOICE_MAX_ITEMS) break;
  }
  return foods;
}

// ---------- Matching a portion ----------

export interface FoodPortion {
  label: string;
  grams: number;
}

export interface SpokenPortion {
  portion: FoodPortion;
  servings: number;
}

const GRAMS_PER: Partial<Record<SpokenUnit, number>> = { g: 1, ml: 1, oz: 28.35, lb: 453.6 };
const WEIGHT_LABEL: Partial<Record<SpokenUnit, string>> = { g: 'g', ml: 'ml', oz: 'oz', lb: 'lb' };

/** Words a household measure goes by in the food list, and a stand-in when there's none. */
const MEASURE: Partial<Record<SpokenUnit, { words: string[]; else?: { words: string[]; factor: number } }>> = {
  cup: { words: ['cup'] },
  glass: { words: ['glass'], else: { words: ['cup'], factor: 1 } },
  bowl: { words: ['bowl'], else: { words: ['cup'], factor: 1.5 } },
  tbsp: { words: ['tbsp', 'tablespoon'] },
  tsp: { words: ['tsp', 'teaspoon'] },
  slice: { words: ['slice'] },
  piece: { words: ['piece', 'pc'] },
  can: { words: ['can'] },
  scoop: { words: ['scoop'], else: { words: ['serving'], factor: 1 } },
  serving: { words: ['serving'] },
  handful: { words: ['handful'], else: { words: ['oz'], factor: 1 } },
  plate: { words: ['plate'], else: { words: ['serving'], factor: 1.5 } },
  bottle: { words: ['bottle'] },
  bar: { words: ['bar'] },
  stick: { words: ['stick'] },
  strip: { words: ['strip', 'slice'] },
};

const WEIGHT_ONLY = /^\s*\d+(?:\.\d+)?\s*(?:g|oz|lb|ml)\b/i;

export function snapServings(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const quarters = Math.round(value * 4) / 4;
  return Math.min(VOICE_MAX_SERVINGS, Math.max(VOICE_MIN_SERVINGS, quarters));
}

/** How many of something a label is for: "2 waffles" is 2, "0.5 cup" is 0.5, "1 large" is 1, "100 g" is one serving. */
function labelCount(label: string): number {
  if (WEIGHT_ONLY.test(label)) return 1;
  const m = /^(\d+(?:\.\d+)?)/.exec(label.trim());
  const n = m ? Number(m[1]) : 1;
  return n > 0 ? n : 1;
}

/** Only the label's own words count, not its note: "1 cup (4.86 large eggs)" is a cup. */
function hasWord(label: string, words: readonly string[]): boolean {
  const l = (label.split('(')[0] ?? '').toLowerCase();
  return words.some((w) => new RegExp(`\\b${w}s?\\b`).test(l));
}

function formatAmount(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** The food list portion that best matches how much was said, and how many of it. */
export function spokenPortion(portions: readonly FoodPortion[], food: Pick<SpokenFood, 'quantity' | 'unit' | 'size' | 'query'>): SpokenPortion {
  const list = portions.length > 0 ? portions : [{ label: '100 g', grams: 100 }];
  const quantity = food.quantity ?? 1;

  // By weight: one portion of exactly what was said.
  const perUnit = food.unit ? GRAMS_PER[food.unit] : undefined;
  if (food.unit && perUnit) {
    const grams = Math.max(1, Math.round(quantity * perUnit));
    return { portion: { label: `${formatAmount(quantity)} ${WEIGHT_LABEL[food.unit] ?? food.unit}`, grams }, servings: 1 };
  }

  // A household measure: the list's own measure, or a stand-in for it.
  const measure = food.unit ? MEASURE[food.unit] : undefined;
  if (measure) {
    const exact = list.find((p) => hasWord(p.label, measure.words));
    if (exact) return { portion: exact, servings: snapServings(quantity / labelCount(exact.label)) };
    if (measure.else) {
      const alt = measure.else;
      const near = list.find((p) => hasWord(p.label, alt.words));
      if (near) return { portion: near, servings: snapServings((quantity * alt.factor) / labelCount(near.label)) };
    }
  }

  // A count ("2 eggs") or nothing said: a size that matches, the food's own
  // unit ("1 egg"), a medium, then a large, then the first household measure.
  const lastWord = food.query.split(' ').pop() ?? '';
  const household = list.filter((p) => !WEIGHT_ONLY.test(p.label));
  const pick =
    (food.size ? household.find((p) => hasWord(p.label, [food.size as string])) : undefined) ??
    (lastWord.length > 2 ? household.find((p) => hasWord(p.label, [lastWord])) : undefined) ??
    household.find((p) => hasWord(p.label, ['medium'])) ??
    household.find((p) => hasWord(p.label, ['large'])) ??
    household[0] ??
    list[0];
  return { portion: pick, servings: snapServings(quantity / labelCount(pick.label)) };
}

/** Calories and protein for one serving of a portion, from per-100 g values. */
export function portionNumbers(per100: { kcalPer100g: number; proteinGPer100g: number }, grams: number): { calories: number; proteinG: number } {
  return {
    calories: Math.round((per100.kcalPer100g * grams) / 100),
    proteinG: Math.round((per100.proteinGPer100g * grams) / 10) / 10,
  };
}

/** A shorter query to try when the whole one finds nothing: "homemade chicken soup" then "chicken soup". */
export function looserQueries(query: string): string[] {
  const words = query.split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 1; i < words.length && out.length < 2; i += 1) out.push(words.slice(i).join(' '));
  return out.filter((q) => q.length >= 2);
}
