// Why do I feel like this? On a rough day, what may be behind it: a short night,
// the days before a period, a long wait since the last meal. Each clue is
// something she noted herself, today or yesterday. Once there are enough days,
// it's held against her own: "low energy on 6 of 8 days like this, and on 3 of
// 19 others".
//
// Two things going together is as far as it goes. It never names a condition or
// a cause, never says a food fixes anything, and never points at eating less: a
// long wait since a meal is a reason to eat. What she says isn't it goes away.
// Pure; the phone works it out and sends none of it anywhere.

import type { BabyNow, BabyStage } from './baby.ts';
import { cleanStarts, clampCycleDays, type CycleNow, learnedCycleDays, LUTEAL_DAYS, monthNeed, PERIOD_DAYS, type SymptomLog } from './cycle.ts';
import { addDays, daysBetween } from './days.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDay, type FeelGoodDim } from './feelGood.ts';
import { EVENING_FROM, KIND_THINGS, type KindKey } from './kindness.ts';
import type { NutrientWeek } from './nutrients.ts';
import { type ChangeDay, isHotDay, type Trigger, triggersIn } from './perimenopause.ts';
import { spanishStems } from './spanishWords.ts';
import type { LocalDate } from './types.ts';
import type { WorkoutRecord } from './workouts.ts';

const LOW = 2;

// ---------- the clues

export const CLUES = [
  'nights',
  'night',
  'hot',
  'newborn',
  'first',
  'second',
  'third',
  'either',
  'heavy',
  'period',
  'before',
  'stress',
  'dayBefore',
  'noFood',
  'longGap',
  'lateCaffeine',
  'alcohol',
  'caffeine',
  'spicy',
  'moved',
  'dose',
  'water',
  'iron',
  'fiber',
] as const;
export type ClueKey = (typeof CLUES)[number];

/** What can be behind each feeling, the likeliest first. Sleep is last night's, so only what came before it counts. */
const BEHIND: Record<FeelGoodDim, readonly ClueKey[]> = {
  energy: ['nights', 'night', 'noFood', 'longGap', 'newborn', 'first', 'third', 'either', 'heavy', 'hot', 'period', 'moved', 'before', 'stress', 'water', 'iron', 'second'],
  mood: ['newborn', 'nights', 'night', 'before', 'noFood', 'longGap', 'stress', 'hot', 'period', 'first', 'third', 'either', 'water'],
  calm: ['nights', 'night', 'before', 'newborn', 'noFood', 'longGap', 'caffeine', 'hot', 'either'],
  gut: ['first', 'dose', 'period', 'before', 'stress', 'spicy', 'alcohol', 'fiber', 'second', 'third'],
  sleep: ['newborn', 'hot', 'third', 'alcohol', 'lateCaffeine', 'dayBefore', 'before', 'first', 'second', 'either', 'period'],
};

/** The clues that can be told for a day gone by, so today can be held against her own days. */
const COMPARED = ['night', 'hot', 'heavy', 'period', 'before', 'stress', 'dayBefore', 'lateCaffeine', 'alcohol', 'caffeine', 'spicy', 'moved'] as const satisfies readonly ClueKey[];
type Compared = (typeof COMPARED)[number];

export interface WhyMeal {
  /** The app day, and app-day minutes (the day starts at 2am). */
  date: LocalDate;
  minutes: number;
  foodName: string;
}

export interface WhyInput {
  today: LocalDate;
  /** App-day minutes. */
  minutes: number;
  feels: readonly FeelGoodDay[];
  meals: readonly WhyMeal[];
  workouts: readonly Pick<WorkoutRecord, 'date' | 'minutes' | 'intensity'>[];
  /** Null while she doesn't follow her cycle (or it's paused). */
  cycle: { now: CycleNow; cycleDays: number; periodDays: number; starts: readonly LocalDate[]; symptoms: readonly SymptomLog[] } | null;
  /** Her days with hot flashes, or null when she doesn't follow them. */
  changes: readonly ChangeDay[] | null;
  /** Where she is with a pregnancy or a new baby, while she follows it. */
  baby: Exclude<BabyNow, { kind: 'ended' }> | null;
  /** Her plan says pregnant or breastfeeding, and she hasn't said more. */
  either: boolean;
  /** Days since a weekly GLP-1 shot, or null. */
  daysSinceShot: number | null;
  /** Water glasses tapped today. */
  glasses: number;
  week: NutrientWeek;
  fiberTargetG: number;
}

/** After this, caffeine is late enough to still be around at bedtime (2pm). */
export const LATE_CAFFEINE = 14 * 60;
/** Rough nights in this many days, today's included, are more than one bad night. */
const NIGHTS_LOOK = 4;
const NIGHTS_MANY = 3;
/** Nothing logged by now is worth saying, to someone who usually logs. */
const NO_FOOD_FROM = 11 * 60;
const GAP_MINUTES = 5 * 60;
/** Past this, a long wait since dinner is just the night. */
const GAP_UNTIL = 22 * 60;
const USUALLY_LOGS = 3;
const WATER_FROM = 14 * 60;
const WATER_LITTLE = 3;
const LOGGED_ENOUGH = 5;
const IRON_LITTLE = 2;
const FIBER_SHARE = 0.6;
const HARD_MINUTES = 25;
const LONG_MINUTES = 50;
const SHOT_DAYS = 2;
const NEW_BABY_DAYS = 365;

const lowOn = (day: FeelGoodDay | undefined, dim: FeelGoodDim) => day !== undefined && day[dim] <= LOW;

/** Whether a day was in a period, or in the week before one. Null when the dates can't say. */
export function monthOn(date: LocalDate, cycle: NonNullable<WhyInput['cycle']>): 'period' | 'before' | 'other' | null {
  const starts = cleanStarts(cycle.starts);
  const start = starts.find((s) => s <= date);
  const next = [...starts].reverse().find((s) => s > date);
  if (next && daysBetween(date, next) <= 7) return 'before';
  if (!start) return null;
  const length = learnedCycleDays(starts) ?? clampCycleDays(cycle.cycleDays);
  const day = daysBetween(start, date) + 1;
  const bleeding = Math.min(Math.max(cycle.periodDays, PERIOD_DAYS.min), length - LUTEAL_DAYS);
  if (day <= bleeding) return 'period';
  if (next) return 'other';
  // Past her usual length, nobody can say where she is.
  if (day > length) return null;
  return length - day < 7 ? 'before' : 'other';
}

/** Whether a day had a clue. Null when what she noted can't say, and then it isn't counted either way. */
function hadClue(clue: Compared, date: LocalDate, input: WhyInput): boolean | null {
  const feel = input.feels.find((d) => d.date === date);
  const before = addDays(date, -1);
  const mealsOn = (d: LocalDate) => input.meals.filter((m) => m.date === d);
  const ate = (d: LocalDate, trigger: Trigger, from = 0): boolean | null => {
    const meals = mealsOn(d);
    return meals.length === 0 ? null : meals.some((m) => m.minutes >= from && triggersIn(m.foodName).includes(trigger));
  };
  switch (clue) {
    case 'night':
      return feel ? lowOn(feel, 'sleep') : null;
    case 'stress':
      return feel ? lowOn(feel, 'calm') : null;
    case 'dayBefore': {
      const prior = input.feels.find((d) => d.date === before);
      return prior ? lowOn(prior, 'calm') : null;
    }
    case 'hot': {
      const day = input.changes?.find((d) => d.date === date);
      return day ? isHotDay(day) : null;
    }
    case 'heavy': {
      const log = input.cycle?.symptoms.find((s) => s.date === date);
      return log ? log.kinds.includes('heavy') : null;
    }
    case 'period':
    case 'before': {
      const part = input.cycle ? monthOn(date, input.cycle) : null;
      return part === null ? null : part === clue;
    }
    case 'lateCaffeine':
      return ate(before, 'caffeine', LATE_CAFFEINE);
    case 'alcohol':
      return ate(before, 'alcohol');
    case 'caffeine':
      return ate(date, 'caffeine');
    case 'spicy': {
      const sides = [ate(before, 'spicy'), ate(date, 'spicy')];
      return sides.includes(true) ? true : sides[0] === null ? null : false;
    }
    case 'moved': {
      const done = input.workouts.filter((w) => w.date === before);
      return done.reduce((n, w) => n + w.minutes, 0) >= LONG_MINUTES || done.some((w) => w.intensity === 'hard' && w.minutes >= HARD_MINUTES);
    }
  }
}

const isCompared = (clue: ClueKey): clue is Compared => (COMPARED as readonly ClueKey[]).includes(clue);

/** Numbers a clue is said with: rough nights of the last few, hours since a meal, days with iron of the days logged. */
export interface ClueFact {
  n: number;
  of: number;
}

const NO_FACT: ClueFact = { n: 0, of: 0 };

/** Whether a clue is there today, and the numbers it's said with. */
function clueToday(clue: ClueKey, input: WhyInput): ClueFact | null {
  const { today, minutes, week, baby } = input;
  const yes = (on: boolean) => (on ? NO_FACT : null);
  switch (clue) {
    case 'nights': {
      const nights = input.feels.filter((d) => d.date <= today && daysBetween(d.date, today) < NIGHTS_LOOK);
      const rough = nights.filter((d) => lowOn(d, 'sleep')).length;
      return lowOn(input.feels.find((d) => d.date === today), 'sleep') && rough >= NIGHTS_MANY ? { n: rough, of: nights.length } : null;
    }
    // The part of the month comes from the same place the rest of the app reads it.
    case 'period':
    case 'before':
      return yes(input.cycle !== null && monthNeed(input.cycle.now) === clue);
    case 'newborn':
      return yes(baby?.kind === 'born' && baby.days < NEW_BABY_DAYS);
    case 'first':
    case 'second':
    case 'third':
      return yes(baby?.kind === 'expecting' && !baby.longPast && (baby.stage as BabyStage | null) === clue);
    case 'either':
      return yes(input.either || (baby?.kind === 'expecting' && !baby.longPast && baby.stage === null));
    case 'noFood': {
      const from = addDays(today, -7);
      const logs = new Set(input.meals.filter((m) => m.date >= from && m.date < today).map((m) => m.date)).size >= USUALLY_LOGS;
      return yes(logs && minutes >= NO_FOOD_FROM && !input.meals.some((m) => m.date === today));
    }
    case 'longGap': {
      const last = Math.max(...input.meals.filter((m) => m.date === today && m.minutes <= minutes).map((m) => m.minutes), 0);
      return last > 0 && minutes < GAP_UNTIL && minutes - last >= GAP_MINUTES ? { n: Math.round((minutes - last) / 60), of: 0 } : null;
    }
    case 'dose':
      return yes(input.daysSinceShot !== null && input.daysSinceShot <= SHOT_DAYS);
    // With no glass tapped, she may just not be counting.
    case 'water':
      return minutes >= WATER_FROM && input.glasses >= 1 && input.glasses <= WATER_LITTLE ? { n: input.glasses, of: 0 } : null;
    case 'iron':
      return week.loggedDays >= LOGGED_ENOUGH && week.iron.daysHad <= IRON_LITTLE ? { n: week.iron.daysHad, of: week.loggedDays } : null;
    case 'fiber':
      return yes(week.loggedDays >= LOGGED_ENOUGH && week.fiber.averageG !== null && week.fiber.averageG < input.fiberTargetG * FIBER_SHARE);
    default:
      return yes(hadClue(clue, today, input) === true);
  }
}

// ---------- held against her own days

/** Answered days, today's included, before anything is compared, and the fewest on each side. */
export const OWN_DAYS = 10;
const LOOK_DAYS = 60;
const SIDE_MIN = 4;
/** With fewer than this on a side, no difference isn't yet the same as no link. */
const NONE_MIN = 7;

/** How often she felt this way on days with a clue, and on days without it. */
export interface OwnDays {
  low: number;
  of: number;
  otherLow: number;
  others: number;
}

/** `goes`: clearly more often on days with it. `none`: enough days, and no difference to speak of. Null: too soon to say. */
export type OwnVerdict = 'goes' | 'none' | null;

export function ownDays(clue: ClueKey, dim: FeelGoodDim, input: WhyInput): { verdict: OwnVerdict; days: OwnDays | null } {
  // Three rough nights are held against her days after one.
  const key = clue === 'nights' ? 'night' : clue;
  if (!isCompared(key)) return { verdict: null, days: null };
  const from = addDays(input.today, -LOOK_DAYS);
  const past = input.feels.filter((d) => d.date < input.today && d.date >= from);
  const sides = past.map((d) => ({ low: d[dim] <= LOW, had: hadClue(key, d.date, input) })).filter((d) => d.had !== null);
  const withIt = sides.filter((d) => d.had);
  const others = sides.filter((d) => !d.had);
  const days: OwnDays = { low: withIt.filter((d) => d.low).length, of: withIt.length, otherLow: others.filter((d) => d.low).length, others: others.length };
  if (past.length + 1 < OWN_DAYS || days.of < SIDE_MIN || days.others < SIDE_MIN) return { verdict: null, days: null };
  const gap = days.low / days.of - days.otherLow / days.others;
  // Half a day added to each side, so a few lucky days never look certain.
  const p = (n: number, of: number) => (n + 0.5) / (of + 1);
  const [a, b] = [p(days.low, days.of), p(days.otherLow, days.others)];
  const size = (a - b) / Math.sqrt((a * (1 - a)) / days.of + (b * (1 - b)) / days.others);
  if (gap >= 0.3 && size >= 2) return { verdict: 'goes', days };
  if (days.of >= NONE_MIN && days.others >= NONE_MIN && gap < 0.1) return { verdict: 'none', days };
  return { verdict: null, days: null };
}

// ---------- what she says about them

/** "Sounds right" or "Not this time" on a clue. */
export interface WhyVote {
  date: LocalDate;
  dim: FeelGoodDim;
  clue: ClueKey;
  yes: boolean;
}

export const VOTE_KEEP_DAYS = 120;
/** Said no this many more times than yes, a clue waits behind the others. */
const NOT_ME = 3;

export function cleanVote(raw: unknown): WhyVote | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || typeof r.yes !== 'boolean') return null;
  const dim = FEEL_GOOD_DIMS.find((d) => d === r.dim);
  const clue = CLUES.find((c) => c === r.clue);
  return dim && clue ? { date: r.date, dim, clue, yes: r.yes } : null;
}

const sameVote = (a: WhyVote, b: Omit<WhyVote, 'yes'>) => a.date === b.date && a.dim === b.dim && a.clue === b.clue;

/** Adds what she said about a clue today, in place of what she said before. `yes: null` takes it back. */
export function withVote(votes: readonly WhyVote[], vote: Omit<WhyVote, 'yes'> & { yes: boolean | null }): WhyVote[] {
  const { yes, ...about } = vote;
  const from = addDays(vote.date, -VOTE_KEEP_DAYS);
  const rest = votes.filter((v) => !sameVote(v, about) && v.date >= from);
  return yes === null ? rest : [{ ...about, yes }, ...rest];
}

// ---------- the page

export const CLUES_SHOWN = 3;

export interface Clue extends ClueFact {
  key: ClueKey;
  /** Her own days, once they clearly say so. */
  own: OwnDays | null;
  /** She said it sounds right today. */
  yes: boolean;
}

export interface Why {
  dim: FeelGoodDim;
  /** At most three: the ones her own days point to first. */
  clues: Clue[];
  /** There today, but her own days say it makes no clear difference. */
  ruledOut: ClueKey[];
  /** She said "Not this time" to at least one today. */
  putAway: number;
  /** One small thing to do about it. */
  small: SmallThing;
}

/** What felt low today, the lowest first. When two are just as low, what a day is hardest without leads. */
export function feelsOff(day: FeelGoodDay | null): FeelGoodDim[] {
  const order: readonly FeelGoodDim[] = ['energy', 'mood', 'calm', 'gut', 'sleep'];
  return day ? order.filter((d) => day[d] <= LOW).sort((a, b) => day[a] - day[b] || order.indexOf(a) - order.indexOf(b)) : [];
}

export function whyFor(dim: FeelGoodDim, input: WhyInput, votes: readonly WhyVote[], fallback: KindKey): Why {
  const said = (clue: ClueKey) => votes.find((v) => sameVote(v, { date: input.today, dim, clue }))?.yes ?? null;
  const net = (clue: ClueKey) => votes.filter((v) => v.dim === dim && v.clue === clue).reduce((n, v) => n + (v.yes ? 1 : -1), 0);
  const list = BEHIND[dim];
  const there = list.flatMap((key) => {
    const fact = clueToday(key, input);
    return fact ? [{ key, ...fact, ...ownDays(key, dim, input), said: said(key) }] : [];
  });
  // One thing is said once: several rough nights cover last night's, and a heavy day covers the period.
  const covered = (key: ClueKey) => (key === 'night' && there.some((c) => c.key === 'nights')) || (key === 'period' && there.some((c) => c.key === 'heavy'));
  const fits = there.filter((c) => !covered(c.key));
  // What she calls right herself stays, whatever the numbers say.
  const out = fits.filter((c) => c.verdict === 'none' && c.said === null);
  const rank = (c: (typeof fits)[number]) => (c.verdict === 'goes' ? 0 : net(c.key) <= -NOT_ME ? 2 : 1);
  const clues = fits
    .filter((c) => c.said !== false && !out.includes(c))
    .sort((a, b) => rank(a) - rank(b) || list.indexOf(a.key) - list.indexOf(b.key))
    .slice(0, CLUES_SHOWN)
    .map(({ key, n, of, verdict, days, said: yes }): Clue => ({ key, n, of, own: verdict === 'goes' ? days : null, yes: yes === true }));
  const lead = clues.find((c) => c.yes) ?? clues[0] ?? null;
  return {
    dim,
    clues,
    ruledOut: out.map((c) => c.key),
    putAway: fits.filter((c) => c.said === false).length,
    small: lead ? smallThing(lead.key, dim, input.minutes) : { kind: 'gesture', key: fallback },
  };
}

// ---------- one small thing

/** Something to do for herself (a flower in the week's bouquet), three slow breaths, or something to eat. */
export type SmallThing = { kind: 'gesture'; key: KindKey } | { kind: 'breathe' } | { kind: 'eat' };

const NOON = 12 * 60;

export function smallThing(clue: ClueKey, dim: FeelGoodDim, minutes: number): SmallThing {
  const evening = minutes >= EVENING_FROM;
  const gesture = (day: KindKey, late: KindKey = day): SmallThing => ({ kind: 'gesture', key: evening ? late : day });
  switch (clue) {
    case 'noFood':
    case 'longGap':
    case 'iron':
    case 'fiber':
    case 'heavy':
      return { kind: 'eat' };
    case 'stress':
      return { kind: 'breathe' };
    case 'nights':
    case 'night':
      return dim === 'calm' ? { kind: 'breathe' } : gesture(minutes < NOON ? 'sun' : 'lieDown', 'bedEarly');
    case 'newborn':
      return dim === 'mood' || dim === 'calm' ? gesture('help') : gesture('lieDown', 'bedEarly');
    case 'first':
    case 'second':
    case 'third':
    case 'either':
      return dim === 'gut' ? gesture('sitDown') : gesture('lieDown', 'bedEarly');
    case 'before':
    case 'period':
      if (dim === 'mood') return gesture('likeAFriend');
      if (dim === 'calm') return gesture('no');
      if (dim === 'gut') return gesture('warmDrink');
      return clue === 'before' && dim === 'energy' ? gesture('walk', 'bedEarly') : gesture('lieDown', 'bedEarly');
    case 'hot':
      return gesture('window');
    case 'moved':
      return gesture('lieDown', 'bedEarly');
    case 'dayBefore':
    case 'lateCaffeine':
      return gesture('sun', 'twoPages');
    case 'dose':
      return gesture('sitDown');
    case 'spicy':
      return gesture('warmDrink');
    case 'alcohol':
    case 'caffeine':
    case 'water':
      return gesture('water');
  }
}

/** Whether a gesture is one for this time of day (checked by a test, so an idea for the sun never comes at night). */
export function gestureFits(key: KindKey, minutes: number): boolean {
  const { when } = KIND_THINGS[key] as { when?: 'day' | 'evening' };
  return !when || (when === 'evening') === minutes >= EVENING_FROM;
}

// ---------- Coach

const ASKS = /\b(?:why|how come|what'?s (?:wrong|going on) with me|what is wrong with me)\b/;
const ABOUT_ME = /\b(?:i|i'?m|im|my|me)\b/;
const ASKS_ES = /(?:^|[^a-záéíóúñü])(?:por qu[eé]|a qu[eé] se debe|qu[eé] me pasa)(?![a-záéíóúñü])/;

const FEELING_WORDS: readonly [FeelGoodDim, RegExp, RegExp][] = [
  ['sleep', /\b(?:can'?t (?:i )?(?:seem to )?(?:fall a|stay a)?sleep|(?:sleep|sleeping|slept) (?:so |really )?(?:bad(?:ly)?|poorly|terribl[ey])|not sleep(?:ing)?|(?:wake|waking|woke) up (?:at night|at \d+(?:[ap]m)?|so early|all night|every))\b/, spanishStems('no puedo dormir|no duermo|duermo (?:tan |muy )?mal|dorm[ií] (?:tan |muy )?mal|me despierto (?:de noche|en la noche|muy temprano)')],
  ['energy', /\b(?:tired(?! of)|exhausted|drained|worn out|fatigued?|sleepy|no energy|low energy|low on energy|so weak|wiped out)\b/, spanishStems('cansad|agotad|sin energ[ií]a|poca energ[ií]a|sin pilas|con (?:tanto )?sue[ñn]o|fatiga|d[eé]bil')],
  ['calm', /\b(?:stressed|anxious|anxiety|overwhelmed|on edge|tense|nervous|worried)\b/, spanishStems('estresad|ansios|ansiedad|agobiad|abrumad|nervios|tens[oa](?![a-z])|preocupad')],
  ['mood', /\b(?:sad|down(?! to)|low(?! on)|moody|cry(?:ing)?|emotional|irritable|cranky|grumpy|angry|mad|depressed|unhappy)\b/, spanishStems('triste|deca[ií]d|bajone|de malas|de mal humor|irritable|enojad|llor|sensible|deprimid')],
  ['gut', /\b(?:bloated|gassy|queasy|nauseous|nausea|(?:stomach|tummy|belly) (?:hurts?|aches?|is (?:upset|off))|upset (?:stomach|tummy))\b/, spanishStems('hinchad|inflamad|con gases|n[aá]usea|(?:duele|dolor de) (?:el |la )?(?:est[oó]mago|panza|barriga)|est[oó]mago (?:revuelto|mal)')],
];
/** "Why do I feel like this?", with no word for the feeling. */
const LIKE_THIS = /\b(?:feel(?:ing)?|felt) (?:like (?:this|crap|garbage)|this way|so (?:bad|off|awful|terrible)|off|awful|bad)\b|\bwrong with me\b|\bgoing on with me\b/;
const LIKE_THIS_ES = spanishStems('me siento as[ií]|(?:me siento|estoy) (?:tan |muy )?(?:mal|fatal)(?![a-z])|qu[eé] me pasa');
/** Someone else, the gym or a habit: not how her body feels today. */
const NOT_THIS = /\b(?:my|the) (?:\w+ )?(?:son|daughter|kid|kids|child|children|baby|toddler|husband|wife|partner|boyfriend|girlfriend|mom|mum|dad|mother|father|sister|brother|friend|dog|cat)(?:'s)? (?:is|are|was|so|always|feels?|keeps?|won'?t|can'?t)\b|(?:^|[^a-záéíóúñü])mi (?:hij[oa]|beb[eé]|espos[oa]|marido|mam[aá]|pap[aá]|perr[oa]|gat[oa]|herman[oa]|amig[oa]) (?:est[aá]|anda|se siente|no|llora)/;

/** A message to Coach that asks why she feels a certain way, or null. `dim` is null when she doesn't say which. */
export function asksWhy(text: string): { dim: FeelGoodDim | null } | null {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();
  const english = ASKS.test(t) && ABOUT_ME.test(t);
  const spanish = ASKS_ES.test(t);
  if ((!english && !spanish) || NOT_THIS.test(t)) return null;
  const found = FEELING_WORDS.find(([, en, es]) => (english && en.test(t)) || (spanish && es.test(t)));
  if (found) return { dim: found[0] };
  return (english && LIKE_THIS.test(t)) || (spanish && LIKE_THIS_ES.test(t)) ? { dim: null } : null;
}
