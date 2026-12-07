// Ask Coach (Stage 32): a chat with a coach that knows your day. Claude answers
// when it can (the coach-chat Edge Function, one counted AI action a message);
// otherwise the phone's built-in coach answers from the same day, with the
// app's own recipes and craving flips. Pure logic shared by both: what a
// message is about, what the coach knows, and the shape of an AI answer.
//
// The coach never talks about eating less or skipping anything, never guesses
// what a workout burned, never weighs in on medical questions, and never
// brings up calories for someone whose Home is protein only.

import { type AiResponseSpec } from './aiSchemas.ts';
import { s } from './schema.ts';
import type { LocalDate } from './types.ts';

export const COACH_TOPICS = [
  'care',
  'medical',
  'style',
  'craving',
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
    /\b(starv\w*|purg\w*|binge\w*|throw(ing)? up|make (myself|me) (sick|throw up)|stop eating|not eat(ing)?|don'?t eat|skip(ping)? (meals?|eating|breakfast|lunch|dinner)|eat (less|nothing|as little)|fast(ing)? for \w+ days?|hate my body|laxatives?|diet pills?)\b/,
  ],
  ['medical', /\b(diabet\w*|insulin|medications?|meds|blood pressure|cholesterol|kidneys?|chest pain|disease|ibs|crohn'?s|gout|thyroid|prescri\w*|supplement dose)\b/],
  ['style', /\b(allerg\w*|intoleran\w*|vegan|vegetarian|pescatarian|kosher|halal|keto|paleo|gluten|dairy[- ]free|nut[- ]free)\b/],
  ['craving', /\b(crav\w*|sweet tooth|something sweet|something salty|junk food)\b/],
  ['protein', /\b(protein|grams|how am i doing|how'?s my day|how is my day|today so far)\b/],
  ['calories', /\b(calories?|kcal|cals?)\b/],
  ['snack', /\b(snacks?|munch\w*|peckish|between meals|something small|little hungry)\b/],
  ['workout', /\b(workouts?|work out|gym|run|running|lift\w*|training|exercis\w*|pre[- ]?workout|post[- ]?workout|power ?ups?)\b/],
  ['meal', /\b(eat|eating|breakfast|lunch|dinner|supper|meals?|cook\w*|recipes?|food|hungry|make tonight|what (should|can|could) i (make|have))\b/],
  ['week', /\b(week|weekly|progress|how did i do|recap|month)\b/],
  ['streak', /\b(streaks?|in a row|motivat\w*|keep going|give up)\b/],
  ['water', /\b(water|hydrat\w*|thirst\w*|drink)\b/],
  ['sleep', /\b(sleep\w*|tired|exhausted|nap|rest day)\b/],
  ['weight', /\b(weight|lose|losing|fat|pounds|lbs|kgs?|scale|slim|bulk\w*|tone up)\b/],
  ['hello', /^(hi|hey|hello|yo|sup|hiya|good (morning|afternoon|evening))\b/],
  ['thanks', /\b(thanks|thank you|thx|ty|appreciate)\b/],
];

/** What a message is about (for the built-in coach, and the event). */
export function coachTopic(text: string, isCraving: (text: string) => boolean = () => false): CoachTopic {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  if (!t) return 'other';
  for (const [topic, words] of TOPIC_WORDS) {
    if (topic === 'craving' && isCraving(t)) return 'craving';
    if (words.test(t)) return topic;
  }
  return isCraving(t) ? 'craving' : 'other';
}

export type DayPart = 'morning' | 'midday' | 'evening' | 'night';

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

/** Places in the app an answer can point to. */
export const COACH_ACTIONS = ['log', 'ideas', 'flip', 'workout', 'checkin', 'shopping', 'progress', 'health', 'personal'] as const;
export type CoachActionKind = (typeof COACH_ACTIONS)[number];

export interface CoachAiReply {
  reply: string;
  actions: CoachActionKind[];
  /** Short follow-up questions the person might tap next. */
  suggestions: string[];
}

export function coachReplySpec(): AiResponseSpec<CoachAiReply> {
  return {
    name: 'coach_reply',
    schema: s.object({
      reply: s.string({ minLength: 1, maxLength: COACH_REPLY_MAX }),
      actions: s.array(s.enum(COACH_ACTIONS), { minItems: 0, maxItems: 2 }),
      suggestions: s.array(s.string({ minLength: 2, maxLength: 48 }), { minItems: 0, maxItems: 3 }),
    }),
    check: (v) => {
      if (new Set(v.actions).size !== v.actions.length) return 'actions repeat';
      if (/\b(burn(ed|s)? off|earn(ed)? (your|that|the) (food|meal|snack))\b/i.test(v.reply)) return 'talks about burning off food';
      if (/\b(eat less|skip (a |your )?(meal|breakfast|lunch|dinner))\b/i.test(v.reply)) return 'suggests eating less';
      return null;
    },
  };
}

/** The meal for this part of the day (late night is a snack). */
export function mealForDayPart(part: DayPart): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  return part === 'morning' ? 'breakfast' : part === 'midday' ? 'lunch' : part === 'evening' ? 'dinner' : 'snack';
}
