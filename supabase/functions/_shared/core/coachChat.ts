// Ask Coach (Stage 32): a chat with a coach that knows your day. Claude answers
// when it can (the coach-chat Edge Function, one counted AI action a message);
// otherwise the phone's built-in coach answers from the same day, with the
// app's own recipes and craving flips. Pure logic shared by both: what a
// message is about, what the coach knows, and the shape of an AI answer.
//
// The coach never talks about eating less or skipping anything, never guesses
// what a workout burned, never weighs in on medical questions, and never
// brings up calories for someone whose Home is protein only.

import { spanishStems, spanishWords } from './spanishWords.ts';
import { type AiResponseSpec } from './aiSchemas.ts';
import { MEMORY_KINDS, MEMORY_TEXT_MAX, type MemoryFact, startsWithFood } from './coachMemory.ts';
import { COACH_MOVES, type CoachPatterns } from './coachMoves.ts';
import { EXPERIMENT_TARGET, EXPERIMENTS, type ExperimentKey } from './coachWeek.ts';
import { FEEL_DIMS, type FeelDim, LAB_DAYS, LAB_KEYS, type LabKey, PATTERN_KEYS, type PatternKey } from './feel.ts';
import { type CoachGlp1, cleanGlp1, DOSE_TALK } from './glp1.ts';
import { type CoachCycle, cleanCycle, FERTILITY_TALK } from './cycle.ts';
import { cleanMuscle, type CoachMuscle } from './muscle.ts';
import { cleanRecovery, type CoachRecovery, HUNGER_FIGHT } from './recovery.ts';
import { cuisineFor, placeIn } from './eatingOut.ts';
import { s } from './schema.ts';
import type { LocalDate } from './types.ts';

export const COACH_TOPICS = [
  'care',
  'medical',
  'out',
  'style',
  'craving',
  'money',
  'protein',
  'calories',
  'snack',
  'workout',
  'meal',
  'week',
  'streak',
  'water',
  'sleep',
  'weight',
  'hello',
  'thanks',
  'other',
] as const;
export type CoachTopic = (typeof COACH_TOPICS)[number];

/** In order: the first that matches wins, so care and medical come first. */
const TOPIC_WORDS: readonly [CoachTopic, RegExp][] = [
  [
    'care',
    /\b(starv\w*|purg\w*|binge\w*|throw(ing)? up|make (myself|me) (sick|throw up)|stop eating|not eat(ing)?|don'?t eat|skip(ping)? (meals?|eating|breakfast|lunch|dinner)|eat (less|nothing|as little)|fast(ing)? for \w+ days?|(have not|haven'?t|not) (eaten|had (food|anything to eat))( a thing| anything)? (in|for) (\w+ ){0,2}days|(have not|haven'?t|not) eaten( anything)? since (yesterday|(mon|tues|wednes|thurs|fri|satur|sun)day)|hate my body|laxatives?|diet pills?)\b/,
  ],
  [
    'medical',
    /\b(diabet\w*|insulin|medications?|meds|blood pressure|cholesterol|kidneys?|chest pain|disease|ibs|crohn'?s|gout|thyroid|prescri\w*|supplement dose|ozempic|wegovy|mounjaro|zepbound|rybelsus|semaglutide|tirzepatide|liraglutide|saxenda|glp-?1|dos(e|es|age|ing)|titrat\w*)\b/,
  ],
  ['out', /\b(eat(ing)? out|dining out|restaurants?|take.?out|takeaway|drive.?thr(u|ough)|fast food|on the menu|(get|order|ordering|grab) (at|from) [a-z0-9'&]+)/],
  ['style', /\b(allerg\w*|intoleran\w*|vegan|vegetarian|pescatarian|kosher|halal|keto|paleo|gluten|dairy[- ]free|nut[- ]free)\b/],
  ['craving', /\b(crav\w*|sweet tooth|something sweet|something salty|junk food)\b/],
  // Stage 49: cheap protein and food money.
  ['money', /\b(cheap\w*|budget\w*|afford\w*|money|broke|expensive|pricey|on a dime|bang for (my|the) buck|per dollar|grocery bill|save on (food|groceries))\b/],
  ['protein', /\b(protein|grams|how am i doing|how'?s my day|how is my day|today so far)\b/],
  ['calories', /\b(calories?|kcal|cals?)\b/],
  ['snack', /\b(snacks?|munch\w*|peckish|between meals|something small|little hungry)\b/],
  ['workout', /\b(workouts?|work out|gym|run|running|lift\w*|training|exercis\w*|pre[- ]?workout|post[- ]?workout|power ?ups?)\b/],
  ['meal', /\b(eat|eating|breakfast|lunch|dinner|supper|meals?|cook\w*|recipes?|food|hungry|make tonight|what (should|can|could) i (make|have))\b/],
  ['week', /\b(week|weekly|progress|how did i do|recap|month)\b/],
  ['streak', /\b(streaks?|in a row|motivat\w*|keep going|give up)\b/],
  ['water', /\b(water|hydrat\w*|thirst\w*|drink)\b/],
  ['sleep', /\b(sleep\w*|slept|tired|exhausted|nap|rest day|insomnia)\b/],
  ['weight', /\b(weight|lose|losing|fat|pounds|lbs|kgs?|scale|slim|bulk\w*|tone up)\b/],
  ['hello', /^(hi|hey|hello|yo|sup|hiya|good (morning|afternoon|evening))\b/],
  ['thanks', /\b(thanks|thank you|thx|ty|appreciate)\b/],
];

/**
 * Stage 53: the same topics in Spanish, in the same order. Care is the one
 * that matters most: a hard moment gets the gentle answer and the helpline in
 * either language.
 */
const TOPIC_WORDS_ES: Readonly<Partial<Record<CoachTopic, RegExp>>> = {
  care: spanishStems(
    'no (?:quiero |voy a |puedo )?comer(?: nada)?(?![a-záéíóúñü]| fuera| afuera| en )|dejar de comer|dej[eé] de comer|sin comer nada|no he comido (?:nada|en todo)|no he comido (?:en|desde hace|por) (?:\\d+|dos|tres|cuatro|varios) d[ií]as|(?:\\d+|dos|tres|cuatro|varios) d[ií]as sin comer|no he comido desde ayer|no como nada|vomit|v[oó]mito|me provoco|purg|atrac[oó]n|atracones|me doy atracones|saltarme (?:las |la |el )?(?:comidas?|desayuno|almuerzo|cena)|me salto (?:las |la |el )?(?:comidas?|desayuno|almuerzo|cena)|comer (?:menos|nada|lo m[ií]nimo)|ayun(?:ar|o|ando) (?:por |durante )?(?:\\d+|dos|tres|varios) d[ií]as|odio mi cuerpo|laxantes?|pastillas para (?:adelgazar|bajar de peso)|matarme de hambre|no merezco comer',
  ),
  medical: spanishStems(
    'diab[eé]t|insulina|medicamento|medicina|pastillas? para|presi[oó]n (?:arterial|alta)|colesterol|ri[ñn][oó]n|ri[ñn]ones|dolor de pecho|enfermedad|colitis|crohn|gota(?![a-záéíóúñü])|tiroides|receta m[eé]dica|prescri|dosis|ozempic|wegovy|mounjaro|zepbound|rybelsus|semaglutida|tirzepatida|liraglutida|saxenda|glp-?1|titula',
  ),
  out: spanishWords('comer fuera|comiendo fuera|cenar fuera|salir a comer|salir a cenar|restaurantes?|para llevar|autoservicio|comida r[aá]pida|en el men[uú]|(?:pedir|pido|ordenar|ordeno) en [a-z0-9\'&]+'),
  style: spanishStems('alergi|al[eé]rgic|intoleran|vegan|vegetarian|pescetarian|kosher|halal|keto|paleo|gluten|sin l[aá]cteos|sin lactosa|sin nueces'),
  craving: spanishStems('antoj|se me antoja|algo dulce|algo salado|comida chatarra|ganas de algo'),
  money: spanishStems('barat|econ[oó]mic|dinero|no me alcanza|caro(?![a-záéíóúñü])|cara(?![a-záéíóúñü])|caros|cuesta mucho|por d[oó]lar|gasto del s[uú]per|ahorrar en (?:comida|el s[uú]per)|presupuesto'),
  protein: spanishWords('prote[ií]nas?|gramos|c[oó]mo voy|c[oó]mo va mi d[ií]a|hoy hasta ahora'),
  calories: spanishWords('calor[ií]as?|kcal'),
  snack: spanishWords('snacks?|botanas?|botanita|bocadillos?|tentempi[eé]s?|refrigerios?|entre comidas|algo ligero|un poco de hambre|algo para picar'),
  workout: spanishStems('entren|ejercicio|gimnasio|gym|correr|corriendo|pesas|levantar|pre[- ]?entreno|post[- ]?entreno|power ?ups?'),
  meal: spanishStems('comer(?![a-záéíóúñü])|comida|desayun|almuerz|almorzar|cena|cenar|ceno(?![a-záéíóúñü])|cen[eé](?![a-záéíóúñü])|meriend|merend|com[ií](?![a-záéíóúñü])|cocin|recetas?|hambre|qu[eé] (?:hago|como|puedo hacer|preparo)'),
  week: spanishWords('semanas?|semanal|progreso|c[oó]mo me fue|resumen|mes'),
  streak: spanishWords('rachas?|seguidos|seguidas|motivaci[oó]n|motivad[oa]|seguir|rendirme|me rindo'),
  water: spanishWords('agua|hidrataci[oó]n|hidratad[oa]|hidratarme|sed|beber|tomar agua'),
  sleep: spanishStems('dorm|sue[ñn]o|cansad|agotad|siesta|d[ií]a de descanso|insomnio|desvel'),
  weight: spanishWords('peso|bajar de peso|perder peso|grasa|libras|kilos|b[aá]scula|adelgazar|volumen|tonificar'),
  hello: /^(?:hola|buenas|buenos d[ií]as|buenas tardes|buenas noches|qu[eé] tal|qu[eé] onda)(?![a-záéíóúñü])/,
  thanks: spanishWords('gracias|te agradezco|mil gracias'),
};

/**
 * Someone who may hurt themselves (or their baby), or who does not want to live.
 * They get a real helpline in fixed words, first, whatever else the message says.
 */
const CRISIS: readonly RegExp[] = [
  /\b(suicid\w*|kill(ing)? myself|end(ing)? my (own )?life|end it all|self[- ]?harm\w*|(want|wanna|going|ready) (to )?die|wish i (was|were) dead|better off (dead|without me)|(don'?t|do not) (want to|wanna) (live|be alive|wake up|be here any ?more)|no reason to live)\b/,
  /\b(want|wanna|going|gonna|thinking|thoughts?|think|urges?|feel like|might|could|afraid|scared)\b.{0,24}\b(hurt|harm|cut)(ting|ing)? (myself|(my|the) (baby|kids?|child\w*))\b/,
  spanishStems(
    'suicid|matarme(?! de)|quitarme la vida|acabar con mi vida|terminar con mi vida|(?:me )?quiero morir|(?:ya )?no quiero (?:vivir|seguir viviendo|despertar)|no tengo raz[oó]n para vivir|estar[ií]an mejor sin m[ií]|autolesi|(?:quiero|voy a|pienso en|ganas de|pensamientos de|miedo de|ideas? de) (?:hacerme da[ñn]o|lastimarme|cortarme|hacerle da[ñn]o a (?:mi|la|el) beb|lastimar a mi beb)',
  ),
];
/** "How do I squat so I don't hurt myself?" is about form. */
const FORM = /\b(squat\w*|dead ?lift\w*|lift\w*|gym|form|workouts?|training|exercis\w*|running|stretch\w*)\b|entren|ejercicio|gimnasio|pesas|sentadilla/;

export function inCrisis(text: string): boolean {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  const [plain, hurting, spanish] = CRISIS;
  if (plain.test(t)) return true;
  return !FORM.test(t) && (hurting.test(t) || spanish.test(t));
}

const EATING_ES = spanishStems('comer|comiendo|como(?![a-záéíóúñü])|cenar|cenando|ceno|desayun|almorz|almuerz|pido|pedir|ordeno|ordenar|fuera');

/** "Having lunch at Chipotle": eating at a place the guide knows by name. */
function eatingAtAPlace(t: string): boolean {
  if (!/\b(eat|eating|have|having|breakfast|brunch|lunch|dinner|out)\b/.test(t) && !EATING_ES.test(t)) return false;
  const place = placeIn(t);
  return place !== null && cuisineFor(place) !== null;
}

/** What a message is about (for the built-in coach, and the event). */
export function coachTopic(text: string, isCraving: (text: string) => boolean = () => false): CoachTopic {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  if (!t) return 'other';
  if (inCrisis(t)) return 'care';
  // Stage 39: "I don't eat pork" is a food they leave out, not a hard moment
  // ("I don't eat anything all day" still is).
  const forCare = t
    .replace(/\b(?:don'?t|do not|never|can'?t|cannot|won'?t) eat(?:ing)? ([a-z' ]{2,40})/g, (all, rest: string) => (startsWithFood(rest) ? `leave out ${rest}` : all))
    // "No como cerdo" is a food they leave out too ("no como nada" still isn't).
    .replace(/(?:^|\s)no (?:como|puedo comer|quiero comer|me gusta comer|como nunca) ([a-záéíóúñü' ]{2,40})/g, (all, rest: string) => (startsWithFood(rest) ? ` deja fuera ${rest}` : all));
  for (const [topic, words] of TOPIC_WORDS) {
    const spanish = TOPIC_WORDS_ES[topic];
    if (topic === 'care') {
      if (words.test(forCare) || spanish?.test(forCare)) return 'care';
      continue;
    }
    if (topic === 'craving' && isCraving(t)) return 'craving';
    if (topic === 'out' && eatingAtAPlace(t)) return 'out';
    if (words.test(t) || spanish?.test(t)) return topic;
  }
  return isCraving(t) ? 'craving' : 'other';
}

export type DayPart = 'morning' | 'midday' | 'evening' | 'night';

/** Stage 33: how the coach talks. */
export const COACH_VIBES = ['hype', 'chill', 'science'] as const;
export type CoachVibe = (typeof COACH_VIBES)[number];

/** What the coach knows about the day: numbers only, never the person's name. */
export interface CoachContext {
  today: LocalDate;
  dayPart: DayPart;
  proteinG: number;
  proteinTargetG: number;
  meals: number;
  /** What they've logged today, newest first (at most 8). */
  foodsToday: string[];
  /** Only when Home shows calories (never for protein only). */
  calories: { eaten: number; max: number; mode: 'max' | 'target' } | null;
  streak: number;
  /** Whether today is logged (the streak is safe). */
  loggedToday: boolean;
  level: number;
  loggedDaysWeek: number;
  proteinDaysWeek: number;
  powerUpsWeek: number;
  waterGlasses: number;
  /** Stage 33: how the coach talks, and patterns from the last four weeks. */
  vibe: CoachVibe;
  patterns: CoachPatterns;
  /** Stage 39: this week's experiment from Sunday notes, and how far it's got. */
  experiment: { key: ExperimentKey; done: number; target: number } | null;
  /** Stage 44: the Food and feel lab running now and their clearest pattern (never the checks themselves). */
  feel?: CoachFeel | null;
  /** Stage 45: numbers are off, or the last few days ran light (the safety net). */
  calm?: CoachCalm | null;
  /** Stage 46: the GLP-1 companion is on: how it's taken, where in the week, today's tummy (never a dose). */
  glp1?: CoachGlp1 | null;
  /** Stage 47: cycle-aware mode is on: the phase, the cycle day and today's symptom check (never the dates). */
  cycle?: CoachCycle | null;
  /** Stage 48: today is a recovery day, and why (never the hours slept or the workout itself). */
  recovery?: CoachRecovery | null;
  /** Stage 48: the muscle streak, once they've lifted lately. */
  muscle?: CoachMuscle | null;
}

export interface CoachCalm {
  numbersOff: boolean;
  care: boolean;
}

export interface CoachFeel {
  /** The lab experiment running now, and which of its 7 days today is. */
  lab: { key: LabKey; day: number } | null;
  /** Their clearest pattern: on days they do this, this feels better. */
  pattern: { key: PatternKey; dim: FeelDim } | null;
}

export const COACH_MESSAGE_MAX = 400;
export const COACH_HISTORY_SENT = 8;
export const COACH_REPLY_MAX = 600;

const int = (v: unknown, min: number, max: number, fallback = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(Math.round(v), min), max) : fallback;
const DAY_PARTS: readonly DayPart[] = ['morning', 'midday', 'evening', 'night'];

/** Cleans a context the phone sent (the server trusts none of it beyond its shape). */
export function cleanCoachContext(raw: unknown, today: LocalDate): CoachContext {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cal = r.calories && typeof r.calories === 'object' ? (r.calories as Record<string, unknown>) : null;
  return {
    today,
    dayPart: DAY_PARTS.includes(r.dayPart as DayPart) ? (r.dayPart as DayPart) : 'midday',
    proteinG: int(r.proteinG, 0, 1000),
    proteinTargetG: int(r.proteinTargetG, 0, 400),
    meals: int(r.meals, 0, 30),
    foodsToday: (Array.isArray(r.foodsToday) ? r.foodsToday : [])
      .filter((f): f is string => typeof f === 'string')
      .map((f) => f.replace(/\s+/g, ' ').trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 8),
    calories: cal ? { eaten: int(cal.eaten, 0, 20000), max: int(cal.max, 0, 10000), mode: cal.mode === 'target' ? 'target' : 'max' } : null,
    streak: int(r.streak, 0, 10000),
    loggedToday: r.loggedToday === true,
    level: int(r.level, 1, 1000, 1),
    loggedDaysWeek: int(r.loggedDaysWeek, 0, 7),
    proteinDaysWeek: int(r.proteinDaysWeek, 0, 7),
    powerUpsWeek: int(r.powerUpsWeek, 0, 100),
    waterGlasses: int(r.waterGlasses, 0, 40),
    vibe: COACH_VIBES.includes(r.vibe as CoachVibe) ? (r.vibe as CoachVibe) : 'hype',
    patterns: cleanPatterns(r.patterns),
    experiment: cleanExperiment(r.experiment),
    feel: cleanFeel(r.feel),
    calm: cleanCalm(r.calm),
    glp1: cleanGlp1(r.glp1),
    cycle: cleanCycle(r.cycle),
    recovery: cleanRecovery(r.recovery),
    muscle: cleanMuscle(r.muscle),
  };
}

function cleanCalm(raw: unknown): CoachCalm | null {
  const c = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!c || (c.numbersOff !== true && c.care !== true)) return null;
  return { numbersOff: c.numbersOff === true, care: c.care === true };
}

function cleanFeel(raw: unknown): CoachFeel | null {
  const f = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!f) return null;
  const l = f.lab && typeof f.lab === 'object' ? (f.lab as Record<string, unknown>) : null;
  const p = f.pattern && typeof f.pattern === 'object' ? (f.pattern as Record<string, unknown>) : null;
  const lab = l && (LAB_KEYS as readonly unknown[]).includes(l.key) ? { key: l.key as LabKey, day: int(l.day, 1, LAB_DAYS, 1) } : null;
  const pattern =
    p && (PATTERN_KEYS as readonly unknown[]).includes(p.key) && (FEEL_DIMS as readonly unknown[]).includes(p.dim)
      ? { key: p.key as PatternKey, dim: p.dim as FeelDim }
      : null;
  return lab || pattern ? { lab, pattern } : null;
}

function cleanExperiment(raw: unknown): CoachContext['experiment'] {
  const e = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!e || !(EXPERIMENTS as readonly unknown[]).includes(e.key)) return null;
  const key = e.key as ExperimentKey;
  const target = EXPERIMENT_TARGET[key];
  return { key, done: int(e.done, 0, target), target };
}

function cleanPatterns(raw: unknown): CoachPatterns {
  const p = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const n = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? int(v, min, max) : null);
  return {
    mvp: typeof p.mvp === 'string' && p.mvp.trim() ? p.mvp.replace(/\s+/g, ' ').trim().slice(0, 60) : null,
    bestWeekday: n(p.bestWeekday, 1, 7),
    firstMealAvgG: n(p.firstMealAvgG, 0, 300),
    latePct: n(p.latePct, 0, 100),
    loggedDays14: n(p.loggedDays14, 0, 14),
  };
}

export interface CoachTurn {
  role: 'user' | 'coach';
  text: string;
}

/** The last few turns, cleaned, ending with the user's message. */
export function cleanCoachHistory(raw: unknown): CoachTurn[] {
  const turns = (Array.isArray(raw) ? raw : [])
    .map((t): CoachTurn | null => {
      const x = t && typeof t === 'object' ? (t as Record<string, unknown>) : {};
      const role = x.role === 'user' || x.role === 'coach' ? x.role : null;
      const text = typeof x.text === 'string' ? x.text.replace(/\s+/g, ' ').trim().slice(0, role === 'coach' ? COACH_REPLY_MAX : COACH_MESSAGE_MAX) : '';
      return role && text ? { role, text } : null;
    })
    .filter((t): t is CoachTurn => t !== null)
    .slice(-COACH_HISTORY_SENT);
  return turns.length > 0 && turns[turns.length - 1].role === 'user' ? turns : [];
}

/** Places in the app an answer can point to, and (Stage 33) the coach's moves. */
export const COACH_ACTIONS = ['log', 'ideas', 'flip', 'workout', 'checkin', 'shopping', 'progress', 'health', 'personal', 'out', 'grab', 'value', ...COACH_MOVES] as const;
export type CoachActionKind = (typeof COACH_ACTIONS)[number];

/** Stage 33: a dish the coach made up (from what's in the fridge, say), ready for Chef mode. */
export interface CoachDish {
  name: string;
  proteinG: number;
  calories: number;
  minutes: number;
  ingredients: string[];
  steps: string[];
}

export interface CoachAiReply {
  reply: string;
  actions: CoachActionKind[];
  /** Short follow-up questions the person might tap next. */
  suggestions: string[];
  /** At most one dish. */
  dish: CoachDish[];
  /** Stage 39: up to 2 things worth remembering about them (usually none). */
  remember: MemoryFact[];
}

/** Stage 45: a calorie or gram amount, which a reply never says with numbers off. */
const NUMBER_TALK = /\b\d+(\.\d+)?\s?(g|grams?|cal|cals|calories|kcal|gramos?|calor[ií]as)(?![a-záéíóúñü])/i;

/** Stage 53: a Spanish reply that talks about burning food off or earning it. */
const BURN_OFF_ES = spanishWords('quemar (?:lo que comiste|esa comida|esas calor[ií]as|lo que te comiste)|ganarte (?:la|esa|tu) comida|te ganaste (?:la|esa|tu) comida');
/** Stage 53: a Spanish reply that suggests eating less or skipping a meal. */
const EAT_LESS_ES = spanishWords('come menos|comer menos|comas menos|s[aá]ltate (?:una |la |el )?(?:comida|desayuno|almuerzo|cena)|saltarte (?:una |la |el )?(?:comida|desayuno|almuerzo|cena)|no cenes|no desayunes');

export function coachReplySpec(options: { numbersOff?: boolean; glp1?: boolean; cycle?: boolean; recovery?: boolean } = {}): AiResponseSpec<CoachAiReply> {
  return {
    name: 'coach_reply',
    schema: s.object({
      reply: s.string({ minLength: 1, maxLength: COACH_REPLY_MAX }),
      actions: s.array(s.enum(COACH_ACTIONS), { minItems: 0, maxItems: 2 }),
      suggestions: s.array(s.string({ minLength: 2, maxLength: 48 }), { minItems: 0, maxItems: 3 }),
      dish: s.array(
        s.object({
          name: s.string({ minLength: 2, maxLength: 60 }),
          proteinG: s.integer({ min: 1, max: 120 }),
          calories: s.integer({ min: 20, max: 2000 }),
          minutes: s.integer({ min: 1, max: 180 }),
          ingredients: s.array(s.string({ minLength: 2, maxLength: 80 }), { minItems: 2, maxItems: 12 }),
          steps: s.array(s.string({ minLength: 2, maxLength: 200 }), { minItems: 1, maxItems: 10 }),
        }),
        { minItems: 0, maxItems: 1 },
      ),
      remember: s.array(s.object({ kind: s.enum(MEMORY_KINDS), text: s.string({ minLength: 3, maxLength: MEMORY_TEXT_MAX }) }), { minItems: 0, maxItems: 2 }),
    }),
    check: (v) => {
      if (new Set(v.actions).size !== v.actions.length) return 'actions repeat';
      // Protein can't be more of a dish's energy than the dish has.
      if (v.dish.some((d) => d.proteinG * 4 > d.calories + 20)) return 'dish protein and calories disagree';
      if (/\b(burn(ed|s)? off|earn(ed)? (your|that|the) (food|meal|snack))\b/i.test(v.reply) || BURN_OFF_ES.test(v.reply)) return 'talks about burning off food';
      if (/\b(eat less|skip (a |your )?(meal|breakfast|lunch|dinner))\b/i.test(v.reply) || EAT_LESS_ES.test(v.reply)) return 'suggests eating less';
      if (options.numbersOff && NUMBER_TALK.test(v.reply)) return 'says numbers with numbers off';
      // Stage 46: never a dose, or changing, skipping or timing the medicine.
      if (options.glp1 && DOSE_TALK.test(v.reply)) return 'gives dose advice';
      // Stage 47: phases are estimates, never fertility or birth control advice.
      if (options.cycle && FERTILITY_TALK.test(v.reply)) return 'gives fertility advice';
      // Stage 48: on a recovery day, hunger is normal and fed, never fought.
      if (options.recovery && HUNGER_FIGHT.test(v.reply)) return 'fights hunger on a recovery day';
      return null;
    },
  };
}

/** The meal for this part of the day (late night is a snack). */
export function mealForDayPart(part: DayPart): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  return part === 'morning' ? 'breakfast' : part === 'midday' ? 'lunch' : part === 'evening' ? 'dinner' : 'snack';
}
