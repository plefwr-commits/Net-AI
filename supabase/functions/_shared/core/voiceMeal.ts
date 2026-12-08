// Talk to log (Stage 34): what someone said they ate, split into foods with an
// amount each, and the food list's portion that matches that amount.
//
// Shared and pure. The voice-log Edge Function cleans what the phone sends with
// it, and the phone uses the splitter in two places: to light up each food as it
// is heard, and to look foods up in the food list when Claude can't answer (no
// key, past the limit, offline). The food list never runs out.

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
];
const JOINED = '\u0001';

const SPLIT = /\s*(?:,|;|!|\?|\.(?=\s|$)|\band then\b|\balong with\b|\bas well as\b|\bfollowed by\b|\band\b|\bwith\b|\bplus\b|&|\bthen\b|\balso\b)\s*/;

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
];

const SIZE_WORDS: [RegExp, SpokenSize][] = [
  [/^(?:extra large|extra-large|jumbo|huge|big|large)\b/, 'large'],
  [/^(?:medium|regular|normal|average)\b/, 'medium'],
  [/^(?:small|little|mini)\b/, 'small'],
];

/** Openers and time words that aren't food. */
const LEADING_FILLER = [
  /^(?:so|okay|ok|um+|uh+|er+|well|oh|like|and|then|also|plus|just|basically|i think|i guess)\b\s*/,
  /^(?:i|we)(?:'ve| have)?\s+(?:just\s+)?(?:had|ate|eaten|got|grabbed|drank|drunk|finished|made|cooked)\b\s*/,
  /^(?:i'm|i am|we're|we are)\s+(?:having|eating|drinking)\b\s*/,
  /^(?:for|at)\s+(?:breakfast|brunch|lunch|dinner|supper|dessert|a snack|snack)\b\s*/,
  /^(?:breakfast|brunch|lunch|dinner|supper|dessert|snack) (?:was|is)\b\s*/,
  /^(?:it was|there was|that was)\b\s*/,
];
const TIME_WORDS =
  /\b(?:this morning|this afternoon|this evening|last night|tonight|today|earlier|just now|for breakfast|for brunch|for lunch|for dinner|for supper|for dessert|for a snack|as a snack|after (?:my |the )?(?:workout|gym|run))\b/g;

const STOP_WORDS = new Set(['of', 'the', 'my', 'some', 'a', 'an', 'fresh', 'homemade', 'yummy', 'delicious', 'nice', 'really', 'very', 'about', 'around', 'like', 'maybe', 'roughly']);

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

/** "one and a half" and "2 and a half" become one number before "and" splits foods. */
function joinHalves(text: string): string {
  return text.replace(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+and\s+a\s+half\b/g, (_m, n: string) => {
    const whole = /^\d+$/.test(n) ? Number(n) : NUMBER_WORDS[n];
    return String(whole + 0.5);
  });
}

function readFood(piece: string): SpokenFood | null {
  const said = stripFiller(piece.replace(new RegExp(JOINED, 'g'), ' and '));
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
    // "2 dozen", "two hundred grams": the word after the number multiplies it.
    const times = /^(dozen|hundred)(?: of)?\b/.exec(rest);
    if (times) {
      quantity *= times[1] === 'dozen' ? 12 : 100;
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
          rest = rest.slice(m[0].length).trim().replace(/^of\b/, '').trim();
          break;
        }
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
  for (const dish of KEEP_TOGETHER) lower = lower.replace(new RegExp(`\\b${dish}\\b`, 'g'), dish.split(' and ').join(` ${JOINED} `));
  const foods: SpokenFood[] = [];
  for (const piece of lower.split(SPLIT)) {
    const food = readFood(tidy(piece).replace(new RegExp(` ?${JOINED} ?`, 'g'), ' and '));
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
