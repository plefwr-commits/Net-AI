// Women part 1: Feel-good tracking. One quick check a day (sleep, energy, mood,
// stress, tummy and what they're craving) that answers with foods for today,
// and what they'd like extra help with. Women see it unless they turn it off;
// everyone else can turn it on in Settings.
//
// Every answer adds something to eat. Nothing here counts calories, suggests
// eating less or says what food can cure. Pure; the phone keeps the answers on
// the phone and sends none of them anywhere.

import type { MonthNeed, Symptom } from './cycle.ts';
import { addDays } from './days.ts';
import { EASY_ON_BURN, ONE_HAND_DISHES, QUEASY_DISHES } from './babyDishes.ts';
import type { MealKind } from './aiSchemas.ts';
import { dishNutrients, type Mineral } from './nutrients.ts';
import { isSpicyDish } from './perimenopause.ts';
import { plantsAndFiber } from './plants.ts';
import { foodScore, HOUSE_DISHES, loveScore, needsNoHeat, type Recipe, type RecipePrefs, recipeEnglish, recipesFor } from './recipes.ts';
import { spanishStems } from './spanishWords.ts';
import type { PlateWhy } from './stageMeals.ts';
import type { LocalDate, Sex } from './types.ts';

// ---------- the check

/** In the order they're asked. */
export const FEEL_GOOD_DIMS = ['sleep', 'energy', 'mood', 'calm', 'gut'] as const;
export type FeelGoodDim = (typeof FEEL_GOOD_DIMS)[number];

/** 1 (rough, very stressed) to 5 (great, very calm): higher always feels better. */
export type FeelLevel = 1 | 2 | 3 | 4 | 5;
export const FEEL_LEVELS: readonly FeelLevel[] = [1, 2, 3, 4, 5];

export const CRAVINGS = ['sweet', 'salty', 'comfort', 'fresh'] as const;
export type Craving = (typeof CRAVINGS)[number];

export interface FeelGoodDay extends Record<FeelGoodDim, FeelLevel> {
  date: LocalDate;
  craving: Craving | null;
  /** When it was tapped (ISO). */
  at: string;
}

const level = (v: unknown): FeelLevel | null => ((FEEL_LEVELS as readonly unknown[]).includes(v) ? (v as FeelLevel) : null);

/** A day read back from storage, or null when it isn't one. */
export function cleanFeelGoodDay(raw: unknown): FeelGoodDay | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  const sleep = level(r.sleep);
  const energy = level(r.energy);
  const mood = level(r.mood);
  const calm = level(r.calm);
  const gut = level(r.gut);
  if (!sleep || !energy || !mood || !calm || !gut) return null;
  const craving = (CRAVINGS as readonly unknown[]).includes(r.craving) ? (r.craving as Craving) : null;
  return { date: r.date, sleep, energy, mood, calm, gut, craving, at: typeof r.at === 'string' ? r.at : `${r.date}T12:00:00.000Z` };
}

/** Adds a day, replacing that day's earlier answer. Newest first. */
export function withFeelGoodDay(days: readonly FeelGoodDay[], day: FeelGoodDay, keepFrom: LocalDate): FeelGoodDay[] {
  return [day, ...days.filter((d) => d.date !== day.date)].filter((d) => d.date >= keepFrom).sort((a, b) => b.date.localeCompare(a.date));
}

/** Women, and anyone who'd rather not say, start with it on. */
export function feelGoodApplies(sex: Sex): boolean {
  return sex !== 'male';
}

/** The last seven days, oldest first, with the answers there are. */
export function feelGoodWeek(days: readonly FeelGoodDay[], today: LocalDate): { date: LocalDate; day: FeelGoodDay | null }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, day: days.find((d) => d.date === date) ?? null };
  });
}

/** Low mood or high stress on this many of the last seven days shows a way to talk to someone. */
export const ROUGH_DAYS = 4;

export function roughPatch(days: readonly FeelGoodDay[], today: LocalDate): boolean {
  return feelGoodWeek(days, today).filter(({ day }) => day !== null && (day.mood <= 2 || day.calm <= 2)).length >= ROUGH_DAYS;
}

// ---------- what they'd like extra help with

export const HELP_TOPICS = ['cycle', 'baby', 'perimenopause', 'energy', 'calm'] as const;
export type HelpTopic = (typeof HELP_TOPICS)[number];

export function cleanHelpTopics(raw: unknown): HelpTopic[] {
  return Array.isArray(raw) ? HELP_TOPICS.filter((t) => raw.includes(t)) : [];
}

/** The topics that make sense for someone. Cycle mode is paused while pregnant or breastfeeding. */
export function helpTopicsFor(who: { sex: Sex; pregnantOrBreastfeeding: boolean }): HelpTopic[] {
  if (who.sex === 'male') return ['energy', 'calm'];
  if (who.pregnantOrBreastfeeding) return ['baby', 'energy', 'calm'];
  return [...HELP_TOPICS];
}

/**
 * The page of help a message to Coach is about ("hot flashes keep me up"), if any.
 * Words with an everyday meaning too (iron, baby, period) need the words around
 * them, so "baby spinach" and "pumping iron" stay about food and the gym.
 */
const TOPIC_WORDS: readonly [HelpTopic, RegExp, RegExp][] = [
  [
    'baby',
    /\b(pregnan\w*|expecting a baby|(new|having a|had a) baby|newborns?|postpartum|post[- ]natal|morning sickness|breast[- ]?(feed\w*|fed|milk)|nursing (a|my) baby|new mom|trimester)\b/,
    spanishStems('embaraz|beb[eé] (?:nuevo|reci[eé]n)|reci[eé]n nacid|posparto|postparto|lactancia|amamant|dando pecho|dar pecho|dar el pecho|n[aá]useas matutinas|trimestre'),
  ],
  [
    'perimenopause',
    /\b((peri|post)?[- ]?menopaus\w*|hot flash(es)?|hot flush(es)?|night sweats?)\b/,
    spanishStems('(?:peri|post|pos)?menop[aá]us|bochorno|sofoco|sudores nocturnos'),
  ],
  [
    'cycle',
    /\b(menstrua\w*|pms|pmdd|my cycle(?! class)|(my|late|next|missed|heavy|irregular|painful) periods?|period (pain|cramps?|bleeding)|heavy bleeding|bleeding (a lot|heavily|between)|spotting|luteal|follicular|ovulat\w*|cramps)\b/,
    spanishStems('menstru|mi ciclo|(?:mi|tu|con la|tengo la) regla(?![a-záéíóúñü])|(?:mi|pr[oó]ximo|[uú]ltimo) per[ií]odo|c[oó]licos|sangrado|sangrando|manchado|s[ií]ndrome premenstrual|ovula|fase l[uú]tea'),
  ],
  [
    'energy',
    /\b(an(a)?emi[ac]|low iron|iron[- ](deficien\w*|levels?|pills?|rich)|enough iron|more iron|(always|so|really|constantly) (tired|exhausted|drained)|tired all the time|no energy|low energy|low on energy|fatigued?)\b/,
    spanishStems('an[eé]mi|hierro baj|falta de hierro|m[aá]s hierro|suficiente hierro|pastillas de hierro|siempre (?:cansad|agotad)|(?:muy|tan) (?:cansad|agotad)|sin energ[ií]a|poca energ[ií]a|sin pilas|fatiga'),
  ],
  [
    'calm',
    /\b(stress\w*|anxi\w*|overwhelm\w*|burn(ed|t)?[- ]?out|can'?t (sleep|relax)|calm down)\b/,
    spanishStems('estr[eé]s|estresad|ansiedad|ansios|agobiad|abrumad|no puedo (?:dormir|relajarme)|calmarme'),
  ],
];

/** Something in the message a doctor should hear about, for someone pregnant or just after a birth. */
const CALL_WORDS: readonly RegExp[] = [/\b(cramp\w*|bleed\w*|spotting|pain\w*|fever|faint\w*)\b/i, spanishStems('c[oó]lico|calambre|sangr|manchad|dolor|fiebre|desmay')];
/** The same, for a period that isn't like the others. */
const HEAVY_WORDS: readonly RegExp[] = [/\b(heav\w*|bleed\w*|spotting|irregular|stopped)\b/i, spanishStems('abundante|sangr|manchad|irregular')];

/** Words that only sound like it: sangria, pain au chocolat, hay fever, a friend spotting you on the bench. */
const SOUNDS_LIKE = /\bspotting (?:me|him|her|them|us|for)\b|sangr[ií]as?|sangritas?|\bpain (?:au|aux|de mie|perdu)\b|(?:caf[eé]|leche) manchad[oa]|\b(?:hay|baby|cabin|spring) fever\b/gi;

/** Whether a message about this page is one to take to a doctor, so Coach says that first. */
export function worthACall(topic: HelpTopic, text: string): boolean {
  if (topic === 'baby') {
    const t = text.replace(SOUNDS_LIKE, ' ');
    return CALL_WORDS.some((re) => re.test(t));
  }
  return topic === 'cycle' && HEAVY_WORDS.some((re) => re.test(text));
}

const GYM_WORDS = /\b(run|running|runs|gym|workouts?|train(ing)?|lift(ing)?|exercis\w*|swim\w*|bik(e|ing)|soccer)\b/i;

/** What a message says about the danger signs of a pregnancy and the year after a birth (CDC, Hear Her). */
export type CallSign = 'moves' | 'head' | 'body' | 'sick';

const CALL_SIGN_WORDS: readonly [CallSign, RegExp, RegExp][] = [
  [
    'moves',
    /\b(my|the) baby\b.{0,40}\b(moving less|moves less|less movement|(not|isn'?t|hasn'?t|stopped|barely) (been )?(mov\w*|kick\w*)|(no|fewer|less) (kicks|kicking))\b|\b(can'?t|don'?t|haven'?t) (feel|felt) (the|my) baby\b/i,
    spanishStems('beb[eé].{0,40}(?:no se (?:mueve|ha movido)|se mueve (?:menos|poco)|dej[oó] de moverse|no patea|menos movimiento)|no siento al beb[eé]'),
  ],
  [
    'head',
    /\b(headaches?|migraines?|head (hurts|is pounding)|blurr\w* vision|vision is blurr\w*|double vision|seeing (spots|double)|can'?t see (well|right)|(face|hands?|feet|ankles?|legs?) (is|are) (so |very |really )?(swollen|swelling)|swollen (face|hands?|feet|ankles?|legs?)|swelling)\b/i,
    spanishStems('dolor(?:es)? de cabeza|duele (?:mucho )?la cabeza|migra[ñn]a|jaqueca|visi[oó]n borrosa|veo (?:borroso|doble|manchas|luces)|hinchaz[oó]n|(?:cara|manos?|pies|tobillos|piernas?) (?:muy )?hinchad'),
  ],
  [
    'body',
    /\b(bleed\w*|spotting|blood (clots?|in my|on my)|fever|temperature of (3[89]|10\d)|(feel|feeling|felt) faint|fainted|fainting|dizzy|dizziness|pass(ed|ing) out|(chest|belly|stomach|pelvic) (pain|hurts)|short(ness)? of breath|(trouble|hard to) breath\w*|can'?t breathe|leaking (fluid|water)|water broke|contractions?)\b/i,
    spanishStems('sangrado|sangrando|sangro|(?:hay|tengo|con|veo) sangre|co[aá]gulos|manchado|fiebre|me desmay|desmayo|maread|mareos?(?![a-z])|(?:dolor (?:de|en el|en la)|duele (?:mucho )?(?:el|la)) (?:pecho|vientre|est[oó]mago|abdomen|barriga|panza)|falta de aire|me falta el aire|no puedo respirar|me cuesta respirar|(?:se me )?rompi[oó] (?:la )?fuente|p[eé]rdida de l[ií]quido|contracciones'),
  ],
  [
    'sick',
    /\b(throw(s|ing)? up|threw up|vomit\w*|puk(e|es|ed|ing)|can'?t (keep|hold) (anything|water|food|it) down)\b/i,
    spanishStems('vomit|v[oó]mito|no (?:retengo|puedo retener) (?:nada|ni el agua|el agua)'),
  ],
];

/** On purpose, it isn't the pregnancy: Coach's answer for a hard time with food is the right one. */
const ON_PURPOSE = /\b(mak(e|ing)|made) myself\b|\bpurg|laxati|laxante|me provoc|provocarme/i;

/** A danger sign in a message from someone pregnant or in the year after a birth, or null. */
export function callSignIn(text: string): CallSign | null {
  if (ON_PURPOSE.test(text)) return null;
  const t = text.replace(/[’]/g, "'").replace(SOUNDS_LIKE, ' ');
  return CALL_SIGN_WORDS.find(([, en, es]) => en.test(t) || es.test(t))?.[0] ?? null;
}

export function helpTopicIn(text: string): HelpTopic | null {
  const t = text
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(SOUNDS_LIKE, ' ')
    // A cramp from running or a tummy bug isn't a period cramp.
    .replace(GYM_WORDS.test(text) ? /\bcramps\b/g : /\b(leg|muscle|calf|foot|stomach|tummy|hand) cramps\b/g, '');
  return TOPIC_WORDS.find(([, en, es]) => en.test(t) || es.test(t))?.[0] ?? null;
}

// ---------- from answers to foods

/** What today asks for: how their body feels, a low answer, a craving, the time of the month, or nothing in particular. */
export const NEEDS = ['queasy', 'heartburn', 'heavy', 'cramps', 'bloated', 'hot', 'sore', 'foggy', 'oneHand', 'hungry', 'backedUp', 'gut', 'sleep', 'energy', 'calm', 'mood', 'sweet', 'salty', 'comfort', 'fresh', 'period', 'before', 'good'] as const;
export type Need = (typeof NEEDS)[number];

const LOW = 2;
/** When two answers are just as low, the tummy leads (it rules foods out), then the night. */
const FIRST: readonly FeelGoodDim[] = ['gut', 'sleep', 'energy', 'calm', 'mood'];

/** What following their cycle adds to a day: what they tapped, and the part of the month when it asks something of food. */
export interface MonthDay {
  signs: readonly Symptom[];
  need: MonthNeed | null;
}

/** The need behind each sign (tired, low mood and cravings come from the check-in's own questions). */
const SIGN_NEEDS: readonly [Need, readonly Symptom[]][] = [
  ['heavy', ['heavy']],
  ['cramps', ['cramps']],
  ['bloated', ['bloating']],
  ['sore', ['headache', 'tender']],
];

/**
 * The day's needs: what they said about their body first, then the lowest
 * answer, the craving, and the time of the month. `change` is what a hot, achy
 * or foggy day asks for, and `baby` what her signs do while she's pregnant or has
 * a new baby. A good day with none of them is just that.
 */
export function needsOf(day: FeelGoodDay | null, month: MonthDay | null = null, change: readonly Need[] = [], baby: readonly Need[] = []): Need[] {
  const signs = SIGN_NEEDS.filter(([, kinds]) => kinds.some((s) => month?.signs.includes(s))).map(([need]) => need);
  const body = NEEDS.filter((n) => signs.includes(n) || change.includes(n) || baby.includes(n));
  const low: Need[] = day ? FIRST.filter((d) => day[d] <= LOW).sort((a, b) => day[a] - day[b] || FIRST.indexOf(a) - FIRST.indexOf(b)) : [];
  const needs: Need[] = [...body, ...low, ...(day?.craving ? [day.craving] : [])];
  // A heavy day has asked for iron already.
  if (month?.need && !(month.need === 'period' && needs.includes('heavy'))) needs.push(month.need);
  return needs.length > 0 ? needs : ['good'];
}

const has = (text: string, words: RegExp) => words.test(text);

const GENTLE = /\b(rice|banana|oats|yogurt|ginger|egg|eggs|toast|plantain|potato)\b/;
/** Spice, beans and raw onion can sit heavy on an unsettled tummy. */
const HEAVY = /\b(gochujang|sriracha|jalapeno|jerk|chili|beans?|chickpeas|lentils|onion|cabbage|broccoli|garam masala)\b/;
/** Milder spice: fine on a bloated day, too much for an upset or queasy one. */
const SPICED = /\b(curry|salsa|pico de gallo|taco seasoning|shawarma seasoning)\b/;
const SWEET = /\b(berries|banana|honey|pineapple|pancakes)\b/;
const SALTY = /\b(sea salt|soy sauce|feta|cotija|queso fresco|cheddar|string cheese|tuna|capers|ranch|teriyaki|tostadas)\b/;
/** What brings a lot of salt in one go: left out on a bloated day. */
const VERY_SALTY = /\b(soy sauce|fish sauce|teriyaki|gochujang|sliced turkey|sausage|smoked salmon|cottage cheese|broth|ranch seasoning|sea salt|capers|tostadas|feta|queso fresco|tuna)\b/;
/** What tends to bring heartburn on: tomato, citrus, vinegar, onion and garlic, chocolate, mint and spice (ACOG). */
const BURNS =
  /\b(tomato|tomatoes|salsa|pico de gallo|marinara|lemon|limes?|orange|pineapple|vinegar|vinaigrette|onions?|garlic|jalapeno|gochujang|sriracha|chili|jerk|curry|garam masala|mustard|mint|chocolate|cocoa|cumin|taco seasoning|shawarma seasoning|ranch|tzatziki|sausage)\b/;
const FIBER_FOODS = /\b(oats|chia|berries|beans|chickpeas|lentils|quinoa|avocado|edamame|broccoli|whole-wheat|whole-grain)\b/;
const COMFORT = /\b(pancakes|pasta|noodles|burrito|chili|fried rice|adobo|bolognese|masala|jollof|arepa|shakshuka|naan|pita|bagel|ranch|shake)\b/;
const FRESH = /\b(cucumber|lime|lemon|mint|lettuce|greens|salsa|pico de gallo|berries|pineapple|tomatoes)\b/;

/** Vitamin C next to iron from plants helps the body take it in. */
const BRIGHT = /\b(orange|lemon|lime|peppers?|tomato|tomatoes|salsa|pico de gallo|broccoli|berries)\b/;
/** Beans, greens, seeds and salmon: foods with magnesium or omega-3. */
const CRAMP_FOODS = ['salmon', 'spinach', 'pumpkin seed', 'chia', 'almond', 'bean', 'lentil', 'banana', 'quinoa', 'oat', 'tofu'];
/** Slow carbs and fiber, for the hungrier days before a period. */
const FILLING = ['oat', 'sweet potato', 'potato', 'quinoa', 'brown rice', 'bean', 'lentil', 'chickpea', 'avocado', 'banana', 'dark chocolate', 'cocoa'];

/** How well a dish answers one need, 0 for not at all. */
export function needScore(recipe: Recipe, need: Need): number {
  const text = recipeEnglish(recipe).toLowerCase();
  const minerals = dishNutrients(recipe.key);
  switch (need) {
    case 'heavy':
    case 'period':
      return minerals.includes('iron') ? 3 + (has(text, BRIGHT) ? 1 : 0) : 0;
    case 'cramps':
      return Math.min(foodScore(recipe, CRAMP_FOODS), 3) + (recipe.steps.length <= 3 ? 1 : 0);
    case 'bloated':
      return has(text, HEAVY) || has(text, VERY_SALTY) ? 0 : has(text, GENTLE) ? 3 : 1;
    case 'before':
      return Math.min(foodScore(recipe, FILLING), 3) + (recipe.proteinG >= 30 ? 1 : 0);
    case 'queasy':
      return QUEASY_DISHES[recipe.key] ?? 0;
    case 'heartburn':
      return has(text, BURNS) ? 0 : (EASY_ON_BURN[recipe.key] ?? 1);
    case 'oneHand':
      return ONE_HAND_DISHES[recipe.key] ?? 0;
    case 'hungry':
      return needScore(recipe, 'before');
    case 'backedUp':
      return dishTags(recipe).includes('fiber') ? 3 : has(text, FIBER_FOODS) ? 1 : 0;
    case 'hot':
      return needsNoHeat(recipe) ? 3 : recipe.minutes <= 10 ? 1 : 0;
    case 'sore':
      return needScore(recipe, 'sleep');
    case 'foggy':
      return needScore(recipe, 'calm');
    case 'gut':
      return has(text, HEAVY) || has(text, SPICED) ? 0 : has(text, GENTLE) ? 3 : 0;
    case 'sleep':
      // Nobody wants a project after a rough night. At dinner the quickest ones take 20 minutes, and those lead.
      return recipe.minutes <= 5 ? 3 : recipe.minutes <= 10 ? 2 : recipe.minutes <= 15 ? 1 : recipe.minutes <= 20 ? 0.5 : 0;
    case 'energy':
      return (minerals.includes('iron') ? 3 : 0) + (recipe.proteinG >= 30 ? 1 : 0);
    case 'calm':
      return recipe.steps.length <= 2 ? 3 : recipe.steps.length === 3 ? 2 : 0;
    case 'mood':
      return has(text, COMFORT) ? 2 : 0;
    case 'sweet':
      return has(text, SWEET) ? 3 : 0;
    case 'salty':
      return has(text, SALTY) ? 3 : 0;
    case 'comfort':
      return has(text, COMFORT) ? 3 : 0;
    case 'fresh':
      return has(text, FRESH) ? 3 : 0;
    case 'good':
      return 0;
  }
}

/** An unsettled, bloated or queasy tummy never gets a dish that sits heavy. */
function settles(recipe: Recipe, needs: readonly Need[]): boolean {
  const upset = needs.includes('gut') || needs.includes('queasy');
  const text = recipeEnglish(recipe).toLowerCase();
  return !((upset || needs.includes('bloated')) && has(text, HEAVY)) && !(upset && has(text, SPICED));
}

/** Whether a dish sits well with today: nothing heavy on an unsettled tummy, less salt when bloated, no spice when queasy or `mild`, nothing that brings heartburn on. */
export function sitsWell(recipe: Recipe, needs: readonly Need[], mild = false): boolean {
  if (!settles(recipe, needs)) return false;
  const text = recipeEnglish(recipe).toLowerCase();
  if (needs.includes('bloated') && !needs.includes('salty') && has(text, VERY_SALTY)) return false;
  if ((mild || needs.includes('queasy')) && isSpicyDish(recipeEnglish(recipe))) return false;
  return !needs.includes('heartburn') || !has(text, BURNS);
}

/** What a chosen topic leans toward, on top of the day's needs. */
function topicScore(recipe: Recipe, topics: readonly HelpTopic[]): number {
  const minerals = dishNutrients(recipe.key);
  let n = 0;
  if (topics.includes('energy') && minerals.includes('iron')) n += 1;
  if (topics.includes('perimenopause')) n += (minerals.includes('calcium') ? 1 : 0) + (recipe.proteinG >= 30 ? 0.5 : 0);
  if (topics.includes('baby')) n += (minerals.length > 0 ? 1 : 0) + (recipe.minutes <= 10 ? 0.5 : 0);
  if (topics.includes('calm') && recipe.steps.length <= 3) n += 0.5;
  return n;
}

const MEALS: readonly MealKind[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export interface FoodPick {
  recipe: Recipe;
  /** The need it answers. */
  why: Need;
  tags: DishTag[];
  /** It's one of her plates for today (stageMeals.ts), and why it's there. */
  plate?: { why: PlateWhy | null };
}

export type DishTag = Mineral | 'fiber';

/** Grams of fiber a serving needs before a dish is called a fiber dish (a quarter of a day's amount). */
export const FIBER_DISH_G = 7;

const TAGS = new Map<string, DishTag[]>();

/** Iron, calcium and fiber a dish brings plenty of. Worked out once a dish: reading its fiber from the ingredients is slow. */
export function dishTags(recipe: Recipe): DishTag[] {
  const known = TAGS.get(recipe.key);
  if (known) return known;
  const fiber = plantsAndFiber(recipe.name, recipe.ingredients).fiberG;
  const tags: DishTag[] = [...dishNutrients(recipe.key), ...(fiber >= FIBER_DISH_G ? (['fiber'] as const) : [])];
  TAGS.set(recipe.key, tags);
  return tags;
}

/** How far below the day's best answer a dish they'd love can be and still go ahead of it (one point is one reason to pick a dish). */
const LOVED_REACH = 1;

/**
 * Dishes for a meal that answer how someone feels: each need in turn gets the
 * dish that suits it best, then the best of the rest fill in. `short` are
 * nutrients they've had on the fewest days, so good days still have a reason.
 * Eating style, allergies and foods left out hold throughout. An unsettled or
 * bloated tummy never gets a dish that sits heavy, and a bloated day gets
 * nothing very salty unless that's the craving. When that leaves too few for a
 * lunch or a dinner, the other one lends its gentle dishes. On a hot day
 * dinner has the lunches that need no cooking too, and a queasy or one-handed
 * day, or one with heartburn, has the dishes made for it at any meal (this meal's
 * own come first when both suit it as well). `mild` leaves out anything spicy.
 * The day turns ties over, so the same answers bring something new tomorrow.
 * Dishes from the kitchens and with the foods they love go first, as setup
 * promises, whenever they answer the need as well; the last of the row is
 * anyone's, and one loved dish on its own isn't back every single day.
 */
export function foodsForNeeds(input: {
  needs: readonly Need[];
  topics: readonly HelpTopic[];
  short: readonly DishTag[];
  meal: MealKind;
  prefs?: RecipePrefs;
  dayNumber: number;
  count: number;
  mild?: boolean;
}): FoodPick[] {
  const { needs, topics, short, meal, prefs, dayNumber, count, mild = false } = input;
  const all = recipesFor(meal, prefs);
  if (all.length === 0) return [];
  const suits = (r: Recipe) => sitsWell(r, needs, mild);
  const fit = all.filter(suits);
  const other = meal === 'lunch' ? 'dinner' : meal === 'dinner' ? 'lunch' : null;
  if (other && fit.length < Math.min(count, all.length)) fit.push(...recipesFor(other, prefs).filter((r) => suits(r) && !all.includes(r)));
  else if (meal === 'dinner' && needs.includes('hot')) fit.push(...recipesFor('lunch', prefs).filter((r) => suits(r) && needsNoHeat(r) && !all.includes(r)));
  const own = new Set(fit);
  // Oats at dinner are fine when that's what stays down, and so is a breakfast burrito with a baby on one arm.
  for (const need of ['queasy', 'heartburn', 'oneHand'] as const) {
    if (!needs.includes(need) || meal === 'snack' || fit.filter((r) => needScore(r, need) >= 2).length >= count) continue;
    for (const kind of MEALS) fit.push(...recipesFor(kind, prefs).filter((r) => needScore(r, need) >= 2 && suits(r) && !fit.includes(r)));
  }
  const settled = all.filter((r) => settles(r, needs));
  const pool = fit.length > 0 ? fit : settled.length > 0 ? settled : all;
  // Each dish is scored once, before any sorting.
  const scored = pool.map((recipe) => {
    const tags = dishTags(recipe);
    const byNeed = needs.map((need) => needScore(recipe, need));
    const all = byNeed.reduce((n, x) => n + x, 0) + topicScore(recipe, topics) + tags.filter((t) => short.includes(t)).length * 0.5;
    return {
      recipe,
      tags,
      byNeed,
      all,
      lent: own.size > 0 && !own.has(recipe) ? 1 : 0,
      turn: (HOUSE_DISHES.indexOf(recipe) + dayNumber) % 7,
      loved: prefs !== undefined && loveScore(recipe, prefs) > 0,
    };
  });
  type Scored = (typeof scored)[number];
  const picks: FoodPick[] = [];
  const lovedSpots = Math.max(1, count - 1);
  /** `reach`: how much less than the best score is still as good, for a dish they'd love. */
  const best = (score: (s: Scored) => number, { takeTurns = false, reach = 0 } = {}) => {
    const able = scored
      .filter((s) => score(s) > 0 && !picks.some((p) => p.recipe.key === s.recipe.key))
      .sort((a, b) => score(b) - score(a) || a.lent - b.lent || (takeTurns ? 0 : b.all - a.all) || a.turn - b.turn);
    const top = able[0];
    if (!top || picks.length >= lovedSpots) return top ?? null;
    const loved = able.filter((s) => s.loved && score(s) >= score(top) - reach && s.lent === top.lent && s.all >= top.all - LOVED_REACH);
    if (loved.length === 0 || (loved.length <= lovedSpots && dayNumber % 2 !== 0)) return top;
    // In the cookbook's own order, so each one has its day.
    loved.sort((a, b) => HOUSE_DISHES.indexOf(a.recipe) - HOUSE_DISHES.indexOf(b.recipe));
    return loved[(dayNumber * lovedSpots) % loved.length];
  };

  needs.forEach((need, i) => {
    if (picks.length >= count || need === 'good') return;
    // Hot flashes can come every day for months: the dishes that suit a hot day take turns.
    const pick = best((s) => s.byNeed[i], { takeTurns: need === 'hot' });
    if (pick) picks.push({ recipe: pick.recipe, why: need, tags: pick.tags });
  });
  while (picks.length < count) {
    const pick = best((s) => 1 + s.all, { reach: LOVED_REACH });
    if (!pick) break;
    // Said by the need it suits best, or as a plain good pick.
    const top = Math.max(...pick.byNeed);
    picks.push({ recipe: pick.recipe, why: top > 0 ? needs[pick.byNeed.indexOf(top)] : 'good', tags: pick.tags });
  }
  return picks;
}

/** The need a topic's page picks its dishes by. */
export const TOPIC_NEEDS: Record<Exclude<HelpTopic, 'cycle'>, readonly Need[]> = {
  baby: ['sleep', 'energy'],
  perimenopause: ['good'],
  energy: ['energy'],
  calm: ['calm', 'comfort'],
};
