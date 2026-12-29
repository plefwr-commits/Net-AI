// Coach moves (Stage 33): things to tap instead of questions to think up. Each
// is pure and works from the day and the log history alone, so it answers the
// same with or without AI:
//   plan     a protein path for the rest of today: when, which dish, how much
//   fridge   pick what's in the kitchen, get the dish that uses the most of it
//   surprise a dish at random (that fits how you eat)
//   quiz     which has more protein? five rounds
//   noticed  patterns in your logs
//   plate    the last meal's protein, and an easy add to boost it
// Nothing here ever suggests eating less: the plate only adds protein, and the
// path only ever adds dishes.

import { english, speaking } from './contentLanguage.ts';
import { addDays, dayNumber, isoWeekday } from './days.ts';
import { COACH_FOODS_ES } from './es/coachFoods.ts';
import { type Avoid, type Diet, suitsDiet } from './personal.ts';
import { HOUSE_DISHES, type Recipe, type RecipePrefs, recipesFor } from './recipes.ts';
import { spanishWords } from './spanishWords.ts';
import type { LocalDate } from './types.ts';

export const COACH_MOVES = ['plan', 'fridge', 'surprise', 'quiz', 'noticed', 'plate'] as const;
export type CoachMove = (typeof COACH_MOVES)[number];

export function isCoachMove(v: unknown): v is CoachMove {
  return (COACH_MOVES as readonly unknown[]).includes(v);
}

/** In order: the first that matches wins. */
const MOVE_WORDS: readonly [CoachMove, RegExp][] = [
  ['fridge', /\b(fridge|pantry|leftovers?|cupboard|what can i (make|cook|eat) with|ingredients i (have|got)|i (only )?(have|got) .+ (at home|in the kitchen))\b/],
  ['plan', /\b(plan (my|the|out|today)|map (out )?(my|the) day|rest of (my|the) day|game ?plan|path to|how do i get there)\b/],
  ['plate', /\b(rate (my|this|that|the)|grade (my|this|that)|how (was|is|did) my (last )?(meal|plate|breakfast|lunch|dinner|snack)( do)?|my plate)\b/],
  ['noticed', /\b(notice[ds]?|patterns?|insights?|analy[sz]e|my habits|spot anything|what do you see|my stats)\b/],
  ['quiz', /\b(quiz|trivia|test me|play a game|let'?s play)\b/],
  ['surprise', /\b(surprise me|random|dealer'?s choice|you (pick|choose)|spin|anything good)\b/],
  // Stage 53: the same in Spanish.
  ['fridge', spanishWords("refri|refrigerador|nevera|heladera|alacena|despensa|sobras|qu[eé] (puedo |hago |cocino |como )(hacer |cocinar |comer |preparar )?con|ingredientes que tengo|tengo .+ en (casa|la cocina|el refri|la nevera)")],
  ['plan', spanishWords('planea (mi|el) d[ií]a|plan para (hoy|mi d[ií]a)|planifica (mi|el) d[ií]a|resto (de mi|del) d[ií]a|c[oó]mo llego')],
  ['plate', spanishWords('califica (mi|este|esta|ese|esa|el|la)|calif[ií]came|c[oó]mo (estuvo|est[aá]) mi (plato|comida|desayuno|almuerzo|cena|snack)|mi plato')],
  ['noticed', spanishWords('qu[eé] (has notado|notas|ves)|patr[oó]n(es)?|analiza|mis h[aá]bitos|mis estad[ií]sticas')],
  ['quiz', spanishWords('quiz|trivia|ponme a prueba|juguemos|jugar un juego')],
  ['surprise', spanishWords('sorpr[eé]ndeme|al azar|lo que sea|t[uú] (elige|escoge|decide)|(elige|escoge|decide) t[uú]')],
];

/** A move asked for in words ("what can I make with eggs and rice?"). */
export function coachMoveFor(text: string): CoachMove | null {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  for (const [move, words] of MOVE_WORDS) if (words.test(t)) return move;
  return null;
}

// ---------- Shared: what suits the eating style ----------

interface Suits {
  diet: Diet;
  contains: readonly Avoid[];
}

function fits(item: Suits, diet: Diet, avoid: readonly Avoid[]): boolean {
  return suitsDiet(item.diet, diet) && !item.contains.some((c) => avoid.includes(c));
}

/** A small seeded shuffle (the same seed gives the same order, for tests and re-renders). */
function seeded(seed: number): () => number {
  // Mixed first, so seeds next to each other (a spin, then the next) start far apart.
  let h = Math.abs(Math.floor(seed)) % 2147483647;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  let x = ((h >>> 0) % 2147483646) + 1;
  return () => {
    x = (x * 48271) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

// ---------- Plan my day: a protein path ----------

export type PathSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'late';

/** App-day minutes (the day runs 2am to 2am, so after midnight is past 1440). */
const SLOTS: readonly { slot: PathSlot; meal: Recipe['meal']; start: number; end: number; main: boolean }[] = [
  { slot: 'breakfast', meal: 'breakfast', start: 120, end: 630, main: true },
  { slot: 'lunch', meal: 'lunch', start: 630, end: 870, main: true },
  { slot: 'snack', meal: 'snack', start: 870, end: 1020, main: false },
  { slot: 'dinner', meal: 'dinner', start: 1020, end: 1290, main: true },
  { slot: 'late', meal: 'snack', start: 1290, end: 1560, main: false },
];

export interface PathStop {
  slot: PathSlot;
  /** The stop is happening now (its window is open). */
  now: boolean;
  /** A built-in recipe ('' for a planned dish). */
  recipeKey: string;
  proteinG: number;
  /** A dish from Plan your week, in place of a recipe (Stage 35). */
  planned?: { id: string; name: string };
}

/** A dish already planned for a meal (Plan your week): the path keeps it. */
export interface FixedStop {
  slot: PathSlot;
  id: string;
  name: string;
  proteinG: number;
}

/** The meal window a time falls in (app-day minutes), or null between 2am and the first. */
export function pathSlotAt(minutes: number): PathSlot | null {
  return SLOTS.find((s) => minutes >= s.start && minutes < s.end)?.slot ?? null;
}

/** When a meal window opens (app-day minutes). */
export function pathSlotStart(slot: PathSlot): number {
  return SLOTS.find((s) => s.slot === slot)?.start ?? 0;
}

/** The start of the app day, for a path planned before the day begins. */
export const PATH_DAY_START = 120;

export interface ProteinPath {
  fromG: number;
  targetG: number;
  stops: PathStop[];
  /** Where the path lands. */
  landsAtG: number;
}

/** Picks the dish closest to what's wanted (at least that much when there is one), turning with the reroll. */
function pickFor(meal: Recipe['meal'], wantG: number, prefs: RecipePrefs, used: Set<string>, reroll: number): Recipe | null {
  const pool = recipesFor(meal, prefs).filter((r) => !used.has(r.key));
  if (pool.length === 0) return null;
  const ranked = [...pool].sort((a, b) => {
    const da = a.proteinG >= wantG ? a.proteinG - wantG : (wantG - a.proteinG) * 2;
    const db = b.proteinG >= wantG ? b.proteinG - wantG : (wantG - b.proteinG) * 2;
    return da - db || b.proteinG - a.proteinG;
  });
  return ranked[reroll % Math.min(3, ranked.length)];
}

/**
 * The rest of today, mapped: the meals still ahead (a window that's passed or
 * already has a meal in it is skipped, never made up), with a snack only when
 * the meals don't get there. A small gap is one stop. A dish planned for a
 * meal still ahead (Plan your week) stays in its place, and the dishes picked
 * around it cover the rest.
 */
export function proteinPath(input: {
  appMinutes: number;
  /** App-day minutes of today's meals. */
  mealMinutes: readonly number[];
  proteinG: number;
  targetG: number;
  prefs: RecipePrefs;
  reroll?: number;
  fixed?: readonly FixedStop[];
}): ProteinPath {
  const { appMinutes, proteinG, targetG, prefs } = input;
  const reroll = input.reroll ?? 0;
  const toGo = Math.max(Math.round(targetG - proteinG), 0);
  const base = { fromG: Math.round(proteinG), targetG: Math.round(targetG) };
  if (toGo === 0) return { ...base, stops: [], landsAtG: Math.round(proteinG) };

  const ahead = SLOTS.filter((s) => s.end > appMinutes);
  const notDone = ahead.filter((s) => !input.mealMinutes.some((m) => m >= s.start && m < s.end));
  // Late in the day with every window used, the last one still takes a snack.
  const open = notDone.length > 0 ? notDone : ahead.slice(-1);
  const used = new Set<string>();
  const stops: PathStop[] = [];
  const isNow = (s: (typeof SLOTS)[number]) => appMinutes >= s.start && appMinutes < s.end;
  const add = (s: (typeof SLOTS)[number] | undefined, want: number) => {
    if (!s) return 0;
    const r = pickFor(s.meal, want, prefs, used, reroll);
    if (!r) return 0;
    used.add(r.key);
    stops.push({ slot: s.slot, now: isNow(s), recipeKey: r.key, proteinG: r.proteinG });
    return r.proteinG;
  };

  let need = toGo;
  const fixedSlots = new Set<PathSlot>();
  for (const s of open) {
    const f = input.fixed?.find((x) => x.slot === s.slot);
    if (!f) continue;
    fixedSlots.add(s.slot);
    stops.push({ slot: s.slot, now: isNow(s), recipeKey: '', proteinG: Math.round(f.proteinG), planned: { id: f.id, name: f.name } });
    need -= Math.round(f.proteinG);
  }
  const free = open.filter((s) => !fixedSlots.has(s.slot));

  if (need <= 0) {
    // The planned dishes get there on their own.
  } else if (need <= 20) {
    add(free[0], need);
  } else {
    const mains = free.filter((s) => s.main);
    mains.forEach((s, i) => {
      need -= add(s, Math.max(Math.ceil(need / (mains.length - i)), 15));
    });
    // A snack (the soonest open one) only when the meals fall short.
    for (const s of free.filter((x) => !x.main)) {
      if (need <= 5) break;
      need -= add(s, need);
    }
  }
  stops.sort((a, b) => SLOTS.findIndex((s) => s.slot === a.slot) - SLOTS.findIndex((s) => s.slot === b.slot));
  return { ...base, stops, landsAtG: Math.round(proteinG + stops.reduce((n, s) => n + s.proteinG, 0)) };
}

// ---------- Fridge raid ----------

export interface FridgeItem extends Suits {
  key: string;
  /** Finds it in a recipe's ingredient line, or in what someone typed. */
  words: RegExp;
}

/** Stage 53: English words, or the same thing in Spanish. */
const orSpanish = (en: RegExp, es: string) => new RegExp(`(?:${en.source})|${spanishWords(es).source}`);

export const FRIDGE_ITEMS: readonly FridgeItem[] = [
  { key: 'eggs', words: orSpanish(/\beggs?\b|egg whites/, 'huevos?|claras'), diet: 'vegetarian', contains: ['eggs'] },
  { key: 'chicken', words: orSpanish(/\bchicken\b/, 'pollo'), diet: 'any', contains: [] },
  { key: 'turkey', words: orSpanish(/\bturkey\b/, 'pavo'), diet: 'any', contains: [] },
  { key: 'beef', words: orSpanish(/\b(ground )?beef\b|\bsteak\b/, 'res|carne molida|bistec|bistecs|filete de res'), diet: 'any', contains: [] },
  { key: 'salmon', words: orSpanish(/\bsalmon\b/, 'salm[oó]n'), diet: 'pescatarian', contains: ['fish'] },
  { key: 'tuna', words: orSpanish(/\btuna\b/, 'at[uú]n'), diet: 'pescatarian', contains: ['fish'] },
  { key: 'shrimp', words: orSpanish(/\bshrimp\b/, 'camar[oó]n|camarones'), diet: 'pescatarian', contains: ['shellfish'] },
  { key: 'tofu', words: orSpanish(/\btofu\b/, 'tofu'), diet: 'vegan', contains: ['soy'] },
  { key: 'yogurt', words: orSpanish(/\byogh?urt\b/, 'yogur|yogurt'), diet: 'vegetarian', contains: ['dairy'] },
  { key: 'cottage', words: orSpanish(/\bcottage cheese\b/, 'queso cottage|reques[oó]n'), diet: 'vegetarian', contains: ['dairy'] },
  { key: 'cheese', words: orSpanish(/\b(cheddar|feta|parmesan|string cheese|mozzarella|cream cheese)\b/, 'parmesano|quesos?(?! cottage)'), diet: 'vegetarian', contains: ['dairy'] },
  { key: 'milk', words: orSpanish(/^(?!.*\b(soy|almond|oat)\b).*\bmilk\b/, 'leche(?! de (soya|soja|almendras?|avena|coco|arroz))'), diet: 'vegetarian', contains: ['dairy'] },
  { key: 'beans', words: orSpanish(/\b(black|kidney|white|pinto) beans\b|\bbeans\b/, 'frijoles|frijol|frijolitos|porotos|habichuelas'), diet: 'vegan', contains: [] },
  { key: 'lentils', words: orSpanish(/\blentils?\b/, 'lentejas?'), diet: 'vegan', contains: [] },
  { key: 'chickpeas', words: orSpanish(/\bchickpeas?\b/, 'garbanzos?'), diet: 'vegan', contains: [] },
  { key: 'edamame', words: orSpanish(/\bedamame\b/, 'edamame'), diet: 'vegan', contains: ['soy'] },
  { key: 'powder', words: orSpanish(/\b(whey|pea) protein\b|\bprotein powder\b/, 'prote[ií]na (whey|de ch[ií]charo|de suero|en polvo)'), diet: 'vegan', contains: [] },
  { key: 'oats', words: orSpanish(/\boats?\b|\boatmeal\b/, 'avena'), diet: 'vegan', contains: [] },
  { key: 'rice', words: orSpanish(/\brice\b/, 'arroz(?! de coliflor)'), diet: 'vegan', contains: [] },
  { key: 'pasta', words: orSpanish(/\bpasta\b|\bnoodles\b|\bspaghetti\b/, 'pasta|fideos|espagueti|tallarines'), diet: 'vegan', contains: ['gluten'] },
  { key: 'bread', words: orSpanish(/\b(bread|toast|tortillas?|wrap|pita|bagel)\b/, 'pan|tortillas?|wrap|pita|bagel|bolillo|tostadas?'), diet: 'vegan', contains: ['gluten'] },
  { key: 'quinoa', words: orSpanish(/\bquinoa\b/, 'quinoa|quinua'), diet: 'vegan', contains: [] },
  {
    key: 'veggies',
    words: orSpanish(
      /\b(spinach|greens|broccoli|vegetables|veggies|lettuce|cucumber|tomato(es)?|onion|celery|carrots?|bell peppers?|peppers|kale|zucchini|mushrooms?)\b/,
      'espinacas?|hojas verdes|br[oó]coli|verduras|vegetales|lechuga|pepinos?|tomates?|jitomates?|cebollas?|apio|zanahorias?|pimientos?|kale|col rizada|calabacitas?|calabac[ií]n|champi[ñn]ones|hongos',
    ),
    diet: 'vegan',
    contains: [],
  },
  { key: 'fruit', words: orSpanish(/\b(berries|banana|pineapple|apple|fruit)\b/, 'frutos rojos|fresas|moras|pl[aá]tanos?|bananas?|pi[ñn]a|manzanas?|frutas?'), diet: 'vegan', contains: [] },
  { key: 'peanut', words: orSpanish(/\bpeanut butter\b/, 'crema de (cacahuate|man[ií])|mantequilla de (cacahuate|man[ií])'), diet: 'vegan', contains: ['nuts'] },
  { key: 'avocado', words: orSpanish(/\bavocados?\b/, 'aguacates?|palta'), diet: 'vegan', contains: [] },
];

/** Kitchen basics that never count as something to buy. */
const STAPLES =
  /\b(salt|black pepper|olive oil|sesame oil|oil|seasoning|garlic|garlic powder|chili powder|baking powder|cumin|turmeric|honey|mustard|soy sauce|ginger|vinaigrette|ice|water|capers|lime juice|lemon)\b/;

export function fridgeItemsFor(diet: Diet, avoid: readonly Avoid[]): FridgeItem[] {
  return FRIDGE_ITEMS.filter((i) => fits(i, diet, avoid));
}

/** The kitchen things named in a message ("eggs, spinach and rice"). */
export function fridgeItemsIn(text: string, diet: Diet, avoid: readonly Avoid[]): string[] {
  const t = text.toLowerCase();
  return fridgeItemsFor(diet, avoid)
    .filter((i) => i.words.test(t))
    .map((i) => i.key);
}

export interface FridgeMatch {
  recipeKey: string;
  /** Ingredient lines covered by what they have. */
  have: string[];
  /** Ingredient lines to get (kitchen basics left out). */
  need: string[];
}

/** Which of the picked kitchen things a dish uses. */
export function fridgeItemsUsed(match: Pick<FridgeMatch, 'have'>, selected: readonly string[]): string[] {
  return FRIDGE_ITEMS.filter((i) => selected.includes(i.key) && match.have.some((line) => i.words.test(line.toLowerCase()))).map((i) => i.key);
}

/**
 * Dishes ranked by how much of them is already in the kitchen: the most of
 * the picked things used, then the most lines covered and the least to buy,
 * then the most protein.
 */
export function fridgeMatches(selected: readonly string[], prefs: RecipePrefs): FridgeMatch[] {
  const items = FRIDGE_ITEMS.filter((i) => selected.includes(i.key));
  if (items.length === 0) return [];
  const pool = HOUSE_DISHES.filter((r) => recipesFor(r.meal, prefs).some((x) => x.key === r.key));
  return pool
    .map((r) => {
      // Matched on the English the dish was written in, shown in the app's language.
      const written = english(r).ingredients;
      const has = written.map((line) => items.some((i) => i.words.test(line.toLowerCase())));
      const have = written.filter((_, n) => has[n]);
      const need = written.filter((line, n) => !has[n] && !STAPLES.test(line.toLowerCase()));
      const shown = (line: string) => r.ingredients[written.indexOf(line)] ?? line;
      return { recipe: r, have: have.map(shown), need: need.map(shown), used: fridgeItemsUsed({ have }, selected).length };
    })
    .filter((m) => m.have.length > 0)
    .sort((a, b) => b.used - a.used || b.have.length * 3 - b.need.length - (a.have.length * 3 - a.need.length) || b.recipe.proteinG - a.recipe.proteinG)
    .map((m) => ({ recipeKey: m.recipe.key, have: [...m.have], need: [...m.need] }));
}

// ---------- Surprise me ----------

/** Any dish that fits how they eat, different with each spin. */
export function surpriseDish(prefs: RecipePrefs, seed: number, notKey: string | null = null): Recipe | null {
  const pool = HOUSE_DISHES.filter((r) => r.key !== notKey && recipesFor(r.meal, prefs).some((x) => x.key === r.key));
  if (pool.length === 0) return null;
  return pool[Math.floor(seeded(seed)() * pool.length)];
}

// ---------- Protein quiz ----------

export interface QuizFood extends Suits {
  key: string;
  name: string;
  /** Typical protein for that amount (USDA values, rounded). */
  proteinG: number;
}

/** Stage 53: food names read in the app's language. */
const NAME_ONLY: ReadonlySet<string> = new Set(['name']);

export const QUIZ_FOODS: readonly QuizFood[] = (
  [
  { key: 'eggs', name: '3 large eggs', proteinG: 19, diet: 'vegetarian', contains: ['eggs'] },
  { key: 'greek-yogurt', name: '1 cup Greek yogurt', proteinG: 24, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'chicken', name: '3 oz chicken breast', proteinG: 26, diet: 'any', contains: [] },
  { key: 'tuna', name: '3 oz canned tuna', proteinG: 20, diet: 'pescatarian', contains: ['fish'] },
  { key: 'salmon', name: '3 oz salmon', proteinG: 22, diet: 'pescatarian', contains: ['fish'] },
  { key: 'shrimp', name: '3 oz shrimp', proteinG: 20, diet: 'pescatarian', contains: ['shellfish'] },
  { key: 'beef', name: '3 oz lean ground beef', proteinG: 22, diet: 'any', contains: [] },
  { key: 'jerky', name: '1 oz beef jerky', proteinG: 9, diet: 'any', contains: [] },
  { key: 'lentils', name: '1 cup cooked lentils', proteinG: 18, diet: 'vegan', contains: [] },
  { key: 'black-beans', name: '1 cup black beans', proteinG: 15, diet: 'vegan', contains: [] },
  { key: 'edamame', name: '1 cup edamame', proteinG: 18, diet: 'vegan', contains: ['soy'] },
  { key: 'tempeh', name: '1/2 cup tempeh', proteinG: 17, diet: 'vegan', contains: ['soy'] },
  { key: 'peanut-butter', name: '2 tbsp peanut butter', proteinG: 7, diet: 'vegan', contains: ['nuts'] },
  { key: 'almonds', name: 'A handful of almonds (1 oz)', proteinG: 6, diet: 'vegan', contains: ['nuts'] },
  { key: 'milk', name: '1 cup milk', proteinG: 8, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'soy-milk', name: '1 cup soy milk', proteinG: 7, diet: 'vegan', contains: ['soy'] },
  { key: 'string-cheese', name: '1 string cheese', proteinG: 7, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'quinoa', name: '1 cup cooked quinoa', proteinG: 8, diet: 'vegan', contains: [] },
  { key: 'oatmeal', name: '1 cup cooked oatmeal', proteinG: 6, diet: 'vegan', contains: [] },
  { key: 'rice', name: '1 cup cooked rice', proteinG: 4, diet: 'vegan', contains: [] },
  { key: 'pasta', name: '1 cup cooked pasta', proteinG: 8, diet: 'vegan', contains: ['gluten'] },
  { key: 'bread', name: '1 slice whole-wheat bread', proteinG: 4, diet: 'vegan', contains: ['gluten'] },
  { key: 'broccoli', name: '1 cup cooked broccoli', proteinG: 4, diet: 'vegan', contains: [] },
  { key: 'avocado', name: '1 avocado', proteinG: 4, diet: 'vegan', contains: [] },
  { key: 'banana', name: '1 banana', proteinG: 1, diet: 'vegan', contains: [] },
  { key: 'hemp', name: '3 tbsp hemp seeds', proteinG: 10, diet: 'vegan', contains: [] },
  { key: 'pumpkin-seeds', name: '1 oz pumpkin seeds', proteinG: 9, diet: 'vegan', contains: [] },
  { key: 'whey', name: '1 scoop whey protein', proteinG: 24, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'chickpeas', name: '1 cup chickpeas', proteinG: 15, diet: 'vegan', contains: [] },
  { key: 'potato', name: '1 baked potato', proteinG: 4, diet: 'vegan', contains: [] },
  ] satisfies QuizFood[]
).map((f) => speaking(f, NAME_ONLY, COACH_FOODS_ES));

export const QUIZ_ROUNDS = 5;
/** Pairs closer than this are too close to call (brands vary). */
export const QUIZ_MIN_GAP = 4;

export interface QuizRound {
  a: string;
  b: string;
}

export function quizFood(key: string): QuizFood | null {
  return QUIZ_FOODS.find((f) => f.key === key) ?? null;
}

/** Which side has more protein: 0 for a, 1 for b. */
export function quizAnswer(round: QuizRound): 0 | 1 {
  return (quizFood(round.a)?.proteinG ?? 0) >= (quizFood(round.b)?.proteinG ?? 0) ? 0 : 1;
}

/** Five rounds of foods that fit how they eat, each food once, never too close to call. */
export function quizRounds(seed: number, diet: Diet, avoid: readonly Avoid[]): QuizRound[] {
  const rand = seeded(seed);
  const pool = QUIZ_FOODS.filter((f) => fits(f, diet, avoid));
  let best: QuizRound[] = [];
  // A shuffled pass pairs most styles in one go; a small pool can need a few more shuffles to find five fair pairs.
  for (let attempt = 0; attempt < 12 && best.length < QUIZ_ROUNDS; attempt++) {
    const order = pool.map((f) => ({ f, r: rand() })).sort((a, b) => a.r - b.r).map((x) => x.f);
    const used = new Set<string>();
    const rounds: QuizRound[] = [];
    for (const first of order) {
      if (rounds.length >= QUIZ_ROUNDS) break;
      if (used.has(first.key)) continue;
      const second = order.find((g) => !used.has(g.key) && g.key !== first.key && Math.abs(g.proteinG - first.proteinG) >= QUIZ_MIN_GAP);
      if (!second) continue;
      used.add(first.key);
      used.add(second.key);
      rounds.push(rand() < 0.5 ? { a: first.key, b: second.key } : { a: second.key, b: first.key });
    }
    if (rounds.length > best.length) best = rounds;
  }
  return best;
}

export type QuizTier = 'perfect' | 'pro' | 'rising' | 'rookie';

export function quizTier(score: number, of: number): QuizTier {
  if (score >= of) return 'perfect';
  if (score >= of - 1) return 'pro';
  if (score >= Math.ceil(of / 2)) return 'rising';
  return 'rookie';
}

// ---------- Rate my plate ----------

export type PlateTier = 'power' | 'solid' | 'boost';

/** By protein alone, never by how much was eaten. */
export function plateTier(proteinG: number): PlateTier {
  return proteinG >= 30 ? 'power' : proteinG >= 20 ? 'solid' : 'boost';
}

/** The meal mark a plate aims for. */
export const PLATE_AIM_G = 30;

export interface Boost extends Suits {
  key: string;
  name: string;
  proteinG: number;
  calories: number;
}

export const BOOSTS: readonly Boost[] = (
  [
  { key: 'eggs', name: '2 eggs', proteinG: 12, calories: 143, diet: 'vegetarian', contains: ['eggs'] },
  { key: 'greek-yogurt', name: '1 cup Greek yogurt', proteinG: 24, calories: 133, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'string-cheese', name: '1 string cheese', proteinG: 7, calories: 80, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'cottage', name: '1/2 cup cottage cheese', proteinG: 12, calories: 90, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'chicken', name: '3 oz chicken breast', proteinG: 26, calories: 140, diet: 'any', contains: [] },
  { key: 'tuna', name: '3 oz canned tuna', proteinG: 20, calories: 99, diet: 'pescatarian', contains: ['fish'] },
  { key: 'whey', name: 'A whey protein shake', proteinG: 24, calories: 120, diet: 'vegetarian', contains: ['dairy'] },
  { key: 'pea', name: 'A pea protein shake', proteinG: 24, calories: 110, diet: 'vegan', contains: [] },
  { key: 'edamame', name: '1/2 cup edamame', proteinG: 9, calories: 94, diet: 'vegan', contains: ['soy'] },
  { key: 'tempeh', name: '1/2 cup tempeh', proteinG: 17, calories: 160, diet: 'vegan', contains: ['soy'] },
  { key: 'hemp', name: '3 tbsp hemp seeds', proteinG: 10, calories: 166, diet: 'vegan', contains: [] },
  { key: 'lentils', name: '1/2 cup lentils', proteinG: 9, calories: 115, diet: 'vegan', contains: [] },
  ] satisfies Boost[]
).map((b) => speaking(b, NAME_ONLY, COACH_FOODS_ES));

export function boostByKey(key: string): Boost | null {
  return BOOSTS.find((b) => b.key === key) ?? null;
}

/**
 * Up to three easy adds that bring the plate to the mark (or close), smallest
 * first, in different sizes (not three 24g shakes).
 */
export function plateBoosts(proteinG: number, diet: Diet, avoid: readonly Avoid[]): string[] {
  if (plateTier(proteinG) === 'power') return [];
  const want = Math.max(PLATE_AIM_G - proteinG, 6);
  const ranked = BOOSTS.filter((b) => fits(b, diet, avoid))
    .map((b) => ({ b, miss: b.proteinG >= want ? b.proteinG - want : (want - b.proteinG) * 2 }))
    .sort((x, y) => x.miss - y.miss || x.b.proteinG - y.b.proteinG)
    .map((x) => x.b);
  const picked: Boost[] = [];
  for (const b of ranked) if (picked.length < 3 && !picked.some((p) => Math.abs(p.proteinG - b.proteinG) <= 2)) picked.push(b);
  for (const b of ranked) if (picked.length < 3 && !picked.includes(b)) picked.push(b);
  return picked.sort((x, y) => x.proteinG - y.proteinG).map((b) => b.key);
}

// ---------- What I noticed ----------

export interface LoggedMeal {
  date: LocalDate;
  /** App-day minutes. */
  minutes: number;
  name: string;
  proteinG: number;
}

export type Insight =
  | { kind: 'early'; days: number }
  | { kind: 'mvp'; food: string; grams: number; times: number }
  | { kind: 'bestDay'; weekday: number; avgG: number }
  | { kind: 'firstMeal'; strongHit: number; strongDays: number; weakHit: number; weakDays: number }
  | { kind: 'firstMealAvg'; avgG: number }
  | { kind: 'timing'; latePct: number }
  | { kind: 'workout'; workoutAvgG: number; restAvgG: number }
  | { kind: 'consistency'; days: number; hits: number };

/** Days of history the patterns look at. */
export const INSIGHT_DAYS = 28;
const LATE = 1020; // 5pm

/** Patterns in the last four weeks of logs (today, still going, is left out). */
export function coachInsights(input: { meals: readonly LoggedMeal[]; workoutDates: readonly LocalDate[]; targetG: number; today: LocalDate }): Insight[] {
  const from = addDays(input.today, -INSIGHT_DAYS);
  const past = input.meals.filter((m) => m.date < input.today && m.date >= from);
  const byDay = new Map<LocalDate, LoggedMeal[]>();
  for (const m of past) byDay.set(m.date, [...(byDay.get(m.date) ?? []), m]);
  const days = [...byDay.entries()].map(([date, meals]) => ({
    date,
    total: meals.reduce((n, m) => n + m.proteinG, 0),
    first: [...meals].sort((a, b) => a.minutes - b.minutes)[0],
    late: meals.filter((m) => m.minutes >= LATE).reduce((n, m) => n + m.proteinG, 0),
  }));
  if (days.length < 3) return [{ kind: 'early', days: days.length }];
  const hit = (total: number) => input.targetG > 0 && total >= input.targetG;
  const avg = (xs: number[]) => Math.round(xs.reduce((n, x) => n + x, 0) / Math.max(xs.length, 1));
  const out: Insight[] = [];

  // The protein MVP: the food that brought the most protein, logged at least twice.
  const foods = new Map<string, { name: string; grams: number; times: number }>();
  for (const m of past) {
    const key = m.name.trim().toLowerCase();
    const f = foods.get(key) ?? { name: m.name.trim(), grams: 0, times: 0 };
    foods.set(key, { ...f, grams: f.grams + m.proteinG, times: f.times + 1 });
  }
  const mvp = [...foods.values()].filter((f) => f.times >= 2).sort((a, b) => b.grams - a.grams)[0];
  if (mvp) out.push({ kind: 'mvp', food: mvp.name, grams: Math.round(mvp.grams), times: mvp.times });

  // How the first meal sets up the day.
  const strong = days.filter((d) => d.first.proteinG >= 25);
  const weak = days.filter((d) => d.first.proteinG < 25);
  const strongRate = strong.filter((d) => hit(d.total)).length / Math.max(strong.length, 1);
  const weakRate = weak.filter((d) => hit(d.total)).length / Math.max(weak.length, 1);
  if (strong.length >= 2 && weak.length >= 2 && strongRate > weakRate) {
    out.push({ kind: 'firstMeal', strongHit: strong.filter((d) => hit(d.total)).length, strongDays: strong.length, weakHit: weak.filter((d) => hit(d.total)).length, weakDays: weak.length });
  } else {
    out.push({ kind: 'firstMealAvg', avgG: avg(days.map((d) => d.first.proteinG)) });
  }

  // The strongest day of the week (two or more of that weekday logged).
  const weekdays = new Map<number, number[]>();
  for (const d of days) weekdays.set(isoWeekday(d.date), [...(weekdays.get(isoWeekday(d.date)) ?? []), d.total]);
  const best = [...weekdays.entries()].filter(([, t]) => t.length >= 2).map(([weekday, t]) => ({ weekday, avgG: avg(t) })).sort((a, b) => b.avgG - a.avgG)[0];
  if (best && weekdays.size >= 3) out.push({ kind: 'bestDay', weekday: best.weekday, avgG: best.avgG });

  // When the protein lands.
  const total = days.reduce((n, d) => n + d.total, 0);
  if (total > 0) out.push({ kind: 'timing', latePct: Math.round((days.reduce((n, d) => n + d.late, 0) / total) * 100) });

  // Workout days and the rest.
  const moved = new Set(input.workoutDates);
  const wd = days.filter((d) => moved.has(d.date));
  const rest = days.filter((d) => !moved.has(d.date));
  if (wd.length >= 2 && rest.length >= 2) out.push({ kind: 'workout', workoutAvgG: avg(wd.map((d) => d.total)), restAvgG: avg(rest.map((d) => d.total)) });

  // The last two weeks.
  const two = addDays(input.today, -14);
  const recent = days.filter((d) => d.date >= two);
  out.push({ kind: 'consistency', days: recent.length, hits: recent.filter((d) => hit(d.total)).length });
  return out;
}

/** What the AI hears about the patterns: plain numbers, never the log itself. */
export interface CoachPatterns {
  mvp: string | null;
  bestWeekday: number | null;
  firstMealAvgG: number | null;
  latePct: number | null;
  loggedDays14: number | null;
}

export function coachPatterns(insights: readonly Insight[]): CoachPatterns {
  const find = <K extends Insight['kind']>(k: K) => insights.find((i) => i.kind === k) as Extract<Insight, { kind: K }> | undefined;
  return {
    mvp: find('mvp')?.food ?? null,
    bestWeekday: find('bestDay')?.weekday ?? null,
    firstMealAvgG: find('firstMealAvg')?.avgG ?? null,
    latePct: find('timing')?.latePct ?? null,
    loggedDays14: find('consistency')?.days ?? null,
  };
}

/** A different seed each day, for anything that rotates. */
export function daySeed(today: LocalDate): number {
  return dayNumber(today);
}
