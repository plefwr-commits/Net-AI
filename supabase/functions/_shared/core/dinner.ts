// Dinner is handled: one tap picks tonight's dinner for everyone at the table.
// It knows who's eating (how many, whether someone small or picky is there, what
// anyone can't have), how she feels today, and what was for dinner lately. Then
// it sizes the ingredients, says how to plate it for a child, and knows what's
// at home already.
//
// The way a child is fed here follows the pediatric advice most used in the US
// (the grown-up decides what's served, the child decides how much), and cutting
// food for under 4 follows the CDC, the AAP and WIC. No numbers for children,
// no rewards, no pressure.

import { contentLanguage, english } from './contentLanguage.ts';
import { addDays, dayNumber } from './days.ts';
import { sizedLine } from './dinnerAmounts.ts';
import { spanishStems } from './spanishWords.ts';
import { FAMILY_DINNERS } from './familyDinners.ts';
import { type DishTag, dishTags, feelGoodApplies, type Need, needScore, sitsWell } from './feelGood.ts';
import { type Avoid, AVOIDS, suitsDiet } from './personal.ts';
import { dishInSpanish, loveScore, needsNoHeat, type Recipe, recipeEnglish, type RecipePrefs, RECIPES, suitsEater } from './recipes.ts';
import { STAGE_DISHES } from './stageDishes.ts';
import type { LocalDate, Sex } from './types.ts';

// ---------- who's at the table

/** Foods a child will nearly always say yes to. */
export const SURE_FOODS = ['pasta', 'rice', 'bread', 'potato', 'eggs', 'cheese', 'yogurt', 'chicken', 'beans', 'fruit', 'crunchy'] as const;
export type SureFood = (typeof SURE_FOODS)[number];

const SURE_CONTAINS: Partial<Record<SureFood, Avoid>> = { pasta: 'gluten', bread: 'gluten', cheese: 'dairy', yogurt: 'dairy', eggs: 'eggs' };

export interface Table {
  grownups: number;
  kids: number;
  /** One of the children is 1 to 3: food is cut small. */
  small: boolean;
  /** One of them is picky. */
  picky: boolean;
  sure: SureFood[];
  /** What anyone at the table can't have, besides what she leaves out herself. */
  avoid: Avoid[];
  noMeat: boolean;
}

export const TABLE_LIMITS = { grownups: { min: 1, max: 8 }, kids: { min: 0, max: 6 } } as const;

export const NEW_TABLE: Table = { grownups: 2, kids: 0, small: false, picky: false, sure: [], avoid: [], noMeat: false };

/** Plates to cook for: a child eats about half of a grown-up's. */
export function platesFor(table: Pick<Table, 'grownups' | 'kids'>): number {
  return table.grownups + table.kids / 2;
}

/** The sure foods that suit everyone's allergies. */
export function sureFoodsFor(avoid: readonly Avoid[]): SureFood[] {
  return SURE_FOODS.filter((food) => {
    const holds = SURE_CONTAINS[food];
    return !holds || !avoid.includes(holds);
  });
}

// ---------- what's kept on the phone

export type Speed = 'any' | 'quick' | 'cold';
export const SPEEDS: readonly Speed[] = ['any', 'quick', 'cold'];
export const QUICK_MINUTES = 20;

export interface Night {
  date: LocalDate;
  key: string;
}

export interface Tonight {
  date: LocalDate;
  speed: Speed;
  /** Dishes shown tonight already, so "Something else" always brings a new one. */
  seen: string[];
  /** What she has at home, by what it is (thingKey). */
  have: string[];
  /** Nobody's cooking tonight, so nothing asks about dinner. */
  off: boolean;
}

export interface DinnerRecord {
  table: Table | null;
  /** Pantry things she said she has: ticked by themselves next time. */
  staples: string[];
  nights: Night[];
  tonight: Tonight | null;
}

export const EMPTY_DINNER: DinnerRecord = { table: null, staples: [], nights: [], tonight: null };

const KEEP_NIGHTS = 21;
const MAX_STAPLES = 80;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const strings = (v: unknown, max = 60): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 80))].slice(-max) : []);
const within = (v: unknown, { min, max }: { min: number; max: number }, fallback: number) => (typeof v === 'number' && Number.isInteger(v) ? Math.min(Math.max(v, min), max) : fallback);

export function cleanTable(raw: unknown): Table | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const kids = within(v.kids, TABLE_LIMITS.kids, 0);
  const avoid = AVOIDS.filter((a) => strings(v.avoid).includes(a));
  return {
    grownups: within(v.grownups, TABLE_LIMITS.grownups, NEW_TABLE.grownups),
    kids,
    small: kids > 0 && v.small === true,
    picky: kids > 0 && v.picky === true,
    sure: kids > 0 ? sureFoodsFor(avoid).filter((f) => strings(v.sure).includes(f)) : [],
    avoid,
    noMeat: v.noMeat === true,
  };
}

export function cleanDinner(raw: unknown): DinnerRecord {
  if (!raw || typeof raw !== 'object') return EMPTY_DINNER;
  const v = raw as Record<string, unknown>;
  const nights = (Array.isArray(v.nights) ? v.nights : []).flatMap((n): Night[] => {
    const x = n as Record<string, unknown> | null;
    return x && typeof x.date === 'string' && DATE.test(x.date) && typeof x.key === 'string' ? [{ date: x.date, key: x.key }] : [];
  });
  const t = v.tonight as Record<string, unknown> | null | undefined;
  const tonight: Tonight | null =
    t && typeof t === 'object' && typeof t.date === 'string' && DATE.test(t.date) ? { date: t.date, speed: SPEEDS.find((s) => s === t.speed) ?? 'any', seen: strings(t.seen), have: strings(t.have), off: t.off === true } : null;
  return { table: cleanTable(v.table), staples: strings(v.staples, MAX_STAPLES), nights, tonight };
}

/** Tonight's record, or a new one on a new day (the tempo chosen yesterday doesn't carry over). */
export function tonightOf(record: DinnerRecord, today: LocalDate): Tonight {
  return record.tonight?.date === today ? record.tonight : { date: today, speed: 'any', seen: [], have: [], off: false };
}

/** One dish a night, the last three weeks. */
export function withNight(nights: readonly Night[], night: Night): Night[] {
  const from = addDays(night.date, -KEEP_NIGHTS);
  return [...nights.filter((n) => n.date !== night.date && n.date >= from), night];
}

/** Women, anyone who'd rather not say, and anyone who turned on the check-in. */
export function dinnerApplies(sex: Sex, checkinOn: boolean): boolean {
  return feelGoodApplies(sex) || checkinOn;
}

// ---------- the dishes

interface TableFacts {
  /** How easily it goes down with children (3 best): familiar, mild, in pieces. */
  easy: 0 | 1 | 2 | 3;
  /** Sure foods that can be lifted out of it plain. */
  has: readonly SureFood[];
}

const FACTS: Readonly<Record<string, TableFacts>> = {
  'turkey-meatball-spaghetti': { easy: 3, has: ['pasta'] },
  'chicken-quesadillas': { easy: 3, has: ['cheese', 'bread', 'chicken', 'beans'] },
  'sheet-pan-fajitas': { easy: 2, has: ['chicken'] },
  'black-bean-sweet-potatoes': { easy: 2, has: ['beans', 'potato'] },
  'breakfast-for-dinner': { easy: 3, has: ['eggs', 'fruit', 'bread'] },
  'chicken-noodle-soup': { easy: 3, has: ['pasta', 'chicken'] },
  'sheet-pan-salmon': { easy: 1, has: ['rice'] },
  'turkey-chili': { easy: 1, has: ['beans'] },
  'chicken-stir-fry': { easy: 2, has: ['rice', 'chicken'] },
  'beef-tacos': { easy: 3, has: [] },
  'garlic-shrimp-pasta': { easy: 2, has: ['pasta'] },
  'peanut-tofu-noodles': { easy: 2, has: ['pasta'] },
  'lentil-bolognese': { easy: 2, has: ['pasta'] },
  'korean-beef-bibimbap': { easy: 2, has: ['rice', 'eggs', 'crunchy'] },
  'teriyaki-salmon-bowl': { easy: 2, has: ['rice', 'crunchy'] },
  'jerk-chicken-rice-peas': { easy: 1, has: ['rice', 'chicken', 'beans'] },
  'peruvian-chicken-green-sauce': { easy: 2, has: ['potato', 'chicken'] },
  'filipino-chicken-adobo': { easy: 2, has: ['rice', 'chicken'] },
  'chicken-jollof-rice': { easy: 1, has: ['chicken'] },
  'chickpea-tofu-masala': { easy: 1, has: ['rice'] },
  'chicken-burrito-bowl': { easy: 3, has: ['rice', 'chicken', 'beans'] },
  'tuna-white-bean-salad': { easy: 1, has: ['beans'] },
  'turkey-hummus-wrap': { easy: 2, has: ['bread', 'crunchy'] },
  'shrimp-quinoa-bowl': { easy: 1, has: ['crunchy'] },
  'greek-chicken-pita': { easy: 2, has: ['bread', 'chicken'] },
  'lentil-egg-salad': { easy: 0, has: ['eggs'] },
  'black-bean-quinoa-bowl': { easy: 1, has: ['beans'] },
  'chickpea-salad-sandwich': { easy: 1, has: ['bread'] },
  'chicken-shawarma-bowl': { easy: 2, has: ['rice', 'chicken', 'crunchy'] },
  'lemongrass-chicken-noodles': { easy: 1, has: ['pasta', 'chicken', 'crunchy'] },
  'shrimp-ceviche-tostadas': { easy: 0, has: [] },
  'tandoori-chicken-wrap': { easy: 2, has: ['bread', 'chicken'] },
  'egg-fried-rice-edamame': { easy: 3, has: ['rice', 'eggs'] },
  'gochujang-chicken-lettuce-wraps': { easy: 1, has: ['rice', 'chicken', 'crunchy'] },
};

/** Everything that makes a dinner: the family dinners, the built-in dinners, and the lunches that work at night. */
export const DINNERS: readonly Recipe[] = [...FAMILY_DINNERS, ...RECIPES.filter((r) => r.meal === 'dinner' || r.meal === 'lunch')];

export const factsOf = (key: string): TableFacts => FACTS[key] ?? { easy: 1, has: [] };

/** The dinners and lunches made for her stage, beside the others when she's in one. */
const HER_DINNERS: readonly Recipe[] = [...DINNERS, ...STAGE_DISHES.filter((r) => r.meal === 'dinner' || r.meal === 'lunch')];

const plainName = (s: string) => s.trim().toLowerCase();
let names: Map<string, Recipe> | null = null;

/** The built-in dinner with this name, in either language (a planned dish keeps its name as it was). */
export function dinnerNamed(name: string): Recipe | null {
  names ??= new Map(HER_DINNERS.flatMap((r) => [english(r).name, dishInSpanish(english(r).name)].map((n) => [plainName(n), r] as const)));
  return names.get(plainName(name)) ?? null;
}

/** What her own choices and the table's come to. */
export function prefsForTable(prefs: RecipePrefs, table: Table): RecipePrefs {
  return { ...prefs, avoid: AVOIDS.filter((a) => prefs.avoid.includes(a) || table.avoid.includes(a)) };
}

/** Why a dish doesn't suit someone at the table: what's in it, or meat. Null when it's fine. */
export function clashWith(recipe: Recipe, prefs: RecipePrefs, table: Table): Avoid | 'meat' | null {
  const all = prefsForTable(prefs, table);
  return recipe.contains.find((c) => all.avoid.includes(c)) ?? (table.noMeat && !suitsDiet(recipe.diet, 'pescatarian') ? 'meat' : null);
}

const MAIN: readonly [string, RegExp][] = [
  ['chicken', /chicken/],
  ['turkey', /turkey/],
  ['beef', /beef/],
  ['shellfish', /shrimp/],
  ['fish', /salmon|tuna|cod\b|sardine/],
  ['plants', /tofu|lentil|bean|chickpea/],
  ['eggs', /eggs?\b/],
];

/** What a dish is mostly made of, so two nights in a row aren't both chicken. */
export function mainOf(recipe: Recipe): string | null {
  const text = recipeEnglish(recipe).toLowerCase().replace(/chicken broth/g, '');
  return MAIN.find(([, words]) => words.test(text))?.[0] ?? null;
}

// ---------- deciding

export interface DinnerAsk {
  table: Table;
  prefs: RecipePrefs;
  /** How she feels today, from the check-in. */
  needs: readonly Need[];
  /** Hot flashes: nothing spicy. */
  mild?: boolean;
  /** Iron, calcium or fiber she's been short of. */
  short: readonly DishTag[];
  nights: readonly Night[];
  /** Names of dishes already planned for the days ahead. */
  planned?: readonly string[];
  /** Her own plate for tonight (stageMeals.ts): it comes first, so the pages agree. */
  lead?: string | null;
  today: LocalDate;
  speed: Speed;
}

export interface DinnerPick {
  recipe: Recipe;
  /** The need of hers it answers best, when it answers one well. */
  why: Need | null;
}

const daysBetween = (from: LocalDate, to: LocalDate) => dayNumber(to) - dayNumber(from);

/** A dish had lately waits its turn. */
function waits(key: string, nights: readonly Night[], today: LocalDate): number {
  const last = nights.filter((n) => n.key === key && n.date < today).reduce<LocalDate | null>((best, n) => (best && best > n.date ? best : n.date), null);
  if (!last) return 0;
  const days = daysBetween(last, today);
  return days <= 4 ? 12 : days <= 8 ? 5 : days <= 14 ? 2 : 0;
}

/** The same dish and day always give the same number between 0 and 1, so the order changes with the days and not with every look. */
function turnOf(key: string, day: number): number {
  let h = 17 + day * 7919;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 104729;
  return h / 104729;
}

export function fitsSpeed(recipe: Recipe, speed: Speed): boolean {
  return speed === 'quick' ? recipe.minutes <= QUICK_MINUTES : speed === 'cold' ? needsNoHeat(recipe) : true;
}

/** Every dinner that everyone at the table can eat. */
export function dinnersFor(prefs: RecipePrefs, table: Table): Recipe[] {
  const all = prefsForTable(prefs, table);
  return (prefs.hers ? HER_DINNERS : DINNERS).filter((r) => suitsEater(r, all) && !(table.noMeat && !suitsDiet(r.diet, 'pescatarian')));
}

const WHY_AT = 2;
const LEADS = 100;

/** Tonight's dinners, best first. The first one is the answer; the rest are "Something else". */
export function rankDinners(ask: DinnerAsk): DinnerPick[] {
  const { table, prefs, needs, short, nights, today } = ask;
  const all = dinnersFor(prefs, table).filter((r) => fitsSpeed(r, ask.speed));
  const gentle = all.filter((r) => sitsWell(r, needs, ask.mild));
  const pool = gentle.length > 0 ? gentle : all;
  const yesterday = nights.find((n) => n.date === addDays(today, -1));
  const before = yesterday ? HER_DINNERS.find((r) => r.key === yesterday.key) : undefined;
  const lastMain = before ? mainOf(before) : null;
  const planned = new Set((ask.planned ?? []).map((name) => dinnerNamed(name)?.key));
  const day = dayNumber(today);
  return pool
    .map((recipe) => {
      const facts = factsOf(recipe.key);
      const byNeed = needs.map((need) => (need === 'good' ? 0 : needScore(recipe, need)));
      const top = Math.max(0, ...byNeed);
      const forHer = byNeed.reduce((n, x, i) => n + x * (i === 0 ? 1 : 0.5), 0) + dishTags(recipe).filter((t) => short.includes(t)).length * 0.75;
      const forKids = table.kids === 0 ? 0 : facts.easy * (table.picky ? 2 : 1.25) + Math.min(2, facts.has.filter((f) => table.sure.includes(f)).length);
      const lately = waits(recipe.key, nights, today) + (planned.has(recipe.key) ? 8 : 0) + (lastMain !== null && mainOf(recipe) === lastMain ? 2 : 0);
      const score = (recipe.key === ask.lead ? LEADS : 0) + forHer + forKids + loveScore(recipe, prefs) * 1.5 + (recipe.meal === 'dinner' ? 1 : 0) + turnOf(recipe.key, day) * 3 - lately;
      return { recipe, why: top >= WHY_AT ? needs[byNeed.indexOf(top)] : null, score };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ recipe, why }) => ({ recipe, why }));
}

/** The next dinner not shown yet tonight; once all have been, it starts again after the one that's there. */
export function nextDinner(ranked: readonly DinnerPick[], seen: readonly string[], now: string | null = null): DinnerPick | null {
  const others = ranked.filter((p) => p.recipe.key !== now);
  return others.find((p) => !seen.includes(p.recipe.key)) ?? others[0] ?? null;
}

/** The same dinners for a run of nights: best first, and never the same main thing two nights in a row while there's another. */
export function spreadOut(ranked: readonly DinnerPick[]): Recipe[] {
  const waiting = ranked.map((p) => ({ recipe: p.recipe, main: mainOf(p.recipe) }));
  const out: Recipe[] = [];
  let last: string | null = null;
  while (waiting.length > 0) {
    const at = Math.max(0, waiting.findIndex((w) => w.main !== last));
    const [next] = waiting.splice(at, 1);
    out.push(next.recipe);
    last = next.main;
  }
  return out;
}

/** Which tempos have at least two dinners, so no chip leads to a dead end. */
export function speedsFor(prefs: RecipePrefs, table: Table): Speed[] {
  const all = dinnersFor(prefs, table);
  return SPEEDS.filter((s) => s === 'any' || all.filter((r) => fitsSpeed(r, s)).length >= 2);
}

// ---------- what to have in the kitchen

export interface Thing {
  /** What it is, without the amount, in English: the same in both languages. */
  key: string;
  line: string;
}

/** What it is, without how much: "2 cloves garlic, smashed" is garlic. */
export function thingKey(line: string): string {
  return line
    .toLowerCase()
    .replace(/^[\d./ ]+/, '')
    .replace(/^(?:oz|cups?|tbsp|tsp|cloves?|cans?|slices?|stalks?|heads?|handfuls?)\s+/, '')
    .replace(/\([^)]*\)\s*/g, '')
    .split(',')[0]
    .trim();
}

/** A dish's ingredients for this many plates, in the content language. */
export function thingsFor(recipe: Recipe, plates: number): Thing[] {
  const language = contentLanguage();
  return english(recipe).ingredients.map((line) => ({ key: thingKey(line), line: sizedLine(language === 'es' ? dishInSpanish(line) : line, plates, language) }));
}

const LASTS =
  /\b(oil|powder|cumin|paprika|masala|seasoning|soy sauce|fish sauce|teriyaki|gochujang|vinegar|vinaigrette|mustard|mayo|sesame seeds|nutritional yeast|bay leaf|breadcrumbs|peanut butter|parmesan|quinoa|pasta|spaghetti|noodles)\b|\brice$/;

/** Bottles, jars and dry goods last more than one dinner: once she says she has one, it stays ticked. A can of beans doesn't. */
export function keeps(key: string): boolean {
  return LASTS.test(key);
}

/** After ticking or unticking something she has at home. */
export function withHave(record: DinnerRecord, today: LocalDate, key: string, have: boolean): DinnerRecord {
  const tonight = tonightOf(record, today);
  const change = (list: readonly string[]) => (have ? [...list.filter((k) => k !== key), key] : list.filter((k) => k !== key));
  return { ...record, staples: keeps(key) ? change(record.staples).slice(-MAX_STAPLES) : record.staples, tonight: { ...tonight, have: change(tonight.have) } };
}

export function hasAtHome(record: DinnerRecord, today: LocalDate, key: string): boolean {
  return record.staples.includes(key) || (record.tonight?.date === today && record.tonight.have.includes(key));
}

// ---------- the child's plate

/** What to put next to dinner: a sure food that's in the dish already, or one to add (a different one each day). */
export function sureThing(recipe: Recipe | null, table: Table, prefs: RecipePrefs, today: LocalDate): { food: SureFood; inDish: boolean } | null {
  const fine = sureFoodsFor(prefsForTable(prefs, table).avoid).filter((f) => table.sure.includes(f));
  const inside = recipe ? factsOf(recipe.key).has.find((f) => fine.includes(f)) : undefined;
  if (inside) return { food: inside, inDish: true };
  if (fine.length === 0) return null;
  return { food: fine[dayNumber(today) % fine.length], inDish: false };
}

export const CUTS = ['fruit', 'tomatoes', 'peanut', 'seeds', 'tostada', 'bones', 'round', 'hard'] as const;
export type Cut = (typeof CUTS)[number];

const CUT_WORDS: Record<Cut, RegExp> = {
  fruit: /\bfruit\b/,
  tomatoes: /cherry tomatoes/,
  peanut: /peanut butter/,
  seeds: /pumpkin seeds/,
  tostada: /tostadas/,
  bones: /salmon|tuna/,
  round: /\bbeans\b|chickpeas|edamame|\bpeas\b/,
  hard: /carrot|cucumber|celery|cabbage|shredded vegetables|stir-fry vegetables/,
};

/** Everything to cut or change for a child of 1 to 3, the ones that matter most first. */
export function cutsFor(recipe: Recipe): Cut[] {
  const text = recipeEnglish(recipe).toLowerCase();
  return CUTS.filter((c) => CUT_WORDS[c].test(text));
}

// ---------- good to know

export const TIPS = ['rice', 'quinoa', 'twoSheets', 'twoRounds', 'microwave', 'poultry', 'beef', 'fish', 'keep'] as const;
export type Tip = (typeof TIPS)[number];

const BIG_TABLE = 4;

/** What helps with this dish at this table: what to start first, room in the pan, when it's done, and what keeps. */
export function tipsFor(recipe: Recipe, plates: number): Tip[] {
  const en = english(recipe);
  const text = en.ingredients.join(' ').toLowerCase();
  const steps = en.steps.join(' ').toLowerCase();
  const raw = !/cooked chicken|cooked shrimp|sliced turkey/.test(text);
  const poultry = raw && /chicken (?:breast|thighs)|ground (?:turkey|chicken)/.test(text);
  const beef = /ground beef/.test(text);
  const fish = raw && /salmon|\bshrimp\b/.test(text);
  const crowds = plates >= BIG_TABLE;
  const sheet = /sheet pan|roast/.test(steps);
  const tips: Tip[] = [];
  if (/cooked rice(?! noodles)/.test(text)) tips.push('rice');
  if (/cooked quinoa/.test(text)) tips.push('quinoa');
  if (crowds && /microwave/.test(steps)) tips.push('microwave');
  if (crowds && sheet) tips.push('twoSheets');
  else if (crowds && (poultry || beef || fish || /tofu/.test(text)) && /brown|sear|crisp|golden|hot pan|a side/.test(steps)) tips.push('twoRounds');
  if (poultry) tips.push('poultry');
  if (beef) tips.push('beef');
  if (fish) tips.push('fish');
  return [...tips, 'keep'];
}

// ---------- asked in words

const KID = String.raw`(?:my |our )?(?:kids?|child|children|son|daughter|toddler|(?:\w+ )?year old|little one|family)`;
const PICKY_EN = new RegExp(String.raw`\bpicky (?:eaters?|kids?|child|toddler)\b|\b${KID} (?:is|are) (?:so |very |really |such a )*picky\b|\b${KID} (?:won ?t|wont|will not|doesn ?t|does not|don ?t|has ?n ?t|has not|refuses? to|never|hates?|only) (?:\w+ ){0,3}?(?:eats?|eaten|dinner|food|veggies|vegetables)\b`);
const DINNER_EN = /\b(?:what ?s|what is|whats) for (?:dinner|supper)\b|\bwhat (?:should|can|do|could) (?:i|we) (?:make|cook|have|eat|do|feed \w+ ?\w*) (?:for )?(?:(?:the |my |our )(?:family|kids?|children) )?(?:for )?(?:dinner|supper|tonight)\b|\b(?:decide|pick|choose|handle|plan) (?:tonight ?s |our |my )?(?:dinner|supper)\b|\bdinner (?:ideas? )?for (?:the |my |our )?(?:family|kids?|children|everyone|all of us|\d+)\b|\bfeed (?:the |my |our )?(?:family|kids|children)\b/;
const DINNER_ES = spanishStems(
  'que (?:hago|preparo|cocino|hacemos|preparamos) (?:de |para )(?:la )?cena|que (?:hay|puedo hacer) (?:de|para) (?:la )?cena|que cen(?:o|amos)|(?:decide|elige|escoge) la cena|cena para (?:la |mi |toda la |mis |los )?(?:familia|ninos|hijos|todos)',
);
const PICKY_ES = spanishStems(
  '(?:hij[oa]s?|nin[oa]s?|peque) (?:no (?:quieren? comer|comen?)|(?:es|son) (?:muy )?(?:quisquillos[oa]s?|melindros[oa]s?|especial(?:es)? para comer)|solo (?:quieren? comer|comen?))',
);

const folded = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, ' ')
    .replace(/\s+/g, ' ');

/** What a message says besides a child not eating, or null when it isn't about that. The rest can still be about her. */
export function besidesPicky(text: string): string | null {
  // The rest keeps its own spelling, so the words that say someone is struggling are still read as they were written.
  const said = text.normalize('NFC').replace(/\s+/g, ' ');
  const m = PICKY_EN.exec(folded(said)) ?? PICKY_ES.exec(folded(said));
  return m ? `${said.slice(0, m.index)} ${said.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim() : null;
}

/** "What's for dinner?" and "My kid won't eat anything": the two questions this page answers. */
export function asksDinner(text: string): 'dinner' | 'picky' | null {
  const clean = folded(text);
  if (besidesPicky(text) !== null) return 'picky';
  return DINNER_EN.test(clean) || DINNER_ES.test(clean) ? 'dinner' : null;
}
