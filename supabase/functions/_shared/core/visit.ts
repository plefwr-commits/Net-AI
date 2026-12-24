// Better help 4: the page she takes to her doctor. What a doctor asks about
// first (the day the last period started, how far apart they come, what she has
// felt and on how many days, what she takes), and the questions she came with.
//
// Everything on it is something she noted herself, counted and never explained:
// no cause, no diagnosis, nothing about birth control or getting pregnant, and
// nothing about her weight. Pure; the phone keeps all of it and sends none of it.

import type { BabyDay, BabyNow, BabyPlan, BabySign } from './baby.ts';
import { cleanStarts, clampCycleDays, learnedCycleDays, PERIOD_DAYS, type Symptom, type SymptomLog } from './cycle.ts';
import { addDays, daysBetween } from './days.ts';
import type { FeelGoodDay } from './feelGood.ts';
import { bledAfterYear, type ChangeDay, isHotDay, MENOPAUSE_DAYS, OFTEN_DAYS, type Trigger } from './perimenopause.ts';
import { spanishStems } from './spanishWords.ts';
import type { LocalDate } from './types.ts';

/** How far back the page looks: eight weeks, about two cycles. */
export const VISIT_LOOK_DAYS = 56;
/** Periods listed, the last one included. */
export const VISIT_PERIODS = 6;
/** A sign noted on one day only is left out (a heavy flow never is). */
const MIN_DAYS = 2;
/** This many days, and at least a third of the ones noted, is often enough to ask about. */
const OFTEN = 5;
const OFTEN_SHARE = 1 / 3;

// ---------- the parts she can take off

export const VISIT_PARTS = ['name', 'stage', 'periods', 'signs', 'changes', 'triggers', 'days'] as const;
export type VisitPart = (typeof VISIT_PARTS)[number];

// ---------- what she has noted

/** How her body felt, in the order a tie is listed. */
export const BODY_ROWS = ['heavy', 'cramps', 'headache', 'swelling', 'queasy', 'heartburn', 'backedUp', 'sore', 'bloating', 'tender'] as const;
export const CHANGE_ROWS = ['flashes', 'sweats', 'achy', 'foggy'] as const;
export const DAY_ROWS = ['sleep', 'energy', 'mood', 'calm', 'gut'] as const;
export type RowKey = (typeof BODY_ROWS)[number] | (typeof CHANGE_ROWS)[number] | (typeof DAY_ROWS)[number];

/** Most of the days it came fall in the week before a period, or during one. */
export type Timing = 'before' | 'during';

export interface VisitRow {
  key: RowKey;
  days: number;
  /** The days she noted anything of the kind. Null for a heavy flow, which is only asked about during a period. */
  of: number | null;
  timing: Timing | null;
  /** Hot flashes: the most in one day. */
  most: number | null;
}

export interface PeriodFacts {
  last: LocalDate;
  daysAgo: number;
  /** The ones before it, newest first. */
  before: LocalDate[];
  /** Days from one start to the next: the shortest and the longest. */
  apart: { least: number; most: number } | null;
  /** How long one lasts, when she has set it herself. */
  length: number | null;
}

export type StageFacts =
  | { kind: 'expecting'; due: LocalDate | null; week: number | null }
  | { kind: 'born'; on: LocalDate; days: number; feeding: boolean }
  /** Her plan says pregnant or breastfeeding, and she hasn't said which. */
  | { kind: 'either' };

export interface VisitFacts {
  from: LocalDate;
  to: LocalDate;
  stage: StageFacts | null;
  periods: PeriodFacts | null;
  signs: VisitRow[];
  changes: VisitRow[];
  /** What her own days say goes with her hot flashes. */
  triggers: Trigger[];
  days: VisitRow[];
  /** Something here shouldn't wait for the visit. */
  call: 'head' | 'bled' | null;
  /** Worth asking about, the most important first. */
  ask: QuestionKey[];
}

export interface VisitInput {
  today: LocalDate;
  cycle: { on: boolean; cycleDays: number; periodDays: number; starts: readonly LocalDate[]; symptoms: readonly SymptomLog[] };
  /** Her plan says pregnant or breastfeeding. */
  gentle: boolean;
  plan: BabyPlan | null;
  /** Where she is, while she follows it. */
  baby: Exclude<BabyNow, { kind: 'ended' }> | null;
  babyDays: readonly BabyDay[];
  /** Null when she doesn't follow perimenopause. */
  changes: { days: readonly ChangeDay[]; goes: readonly Trigger[] } | null;
  feels: readonly FeelGoodDay[];
}

function stageFacts(input: VisitInput): StageFacts | null {
  const { baby, plan, gentle } = input;
  if (baby?.kind === 'born') return { kind: 'born', on: baby.on, days: baby.days, feeding: baby.feeding };
  // Weeks past the due date, nothing is assumed anymore.
  if (baby?.kind === 'expecting') return baby.longPast ? null : { kind: 'expecting', due: baby.due, week: baby.week };
  return gentle && plan === null ? { kind: 'either' } : null;
}

/** A last period this close to where the due date puts it is the one that counts. */
const DUE_SLACK = 30;
const PREGNANT_MOST = 300;

/** The period starts that belong on the page: not the ones from before a birth, or long before a pregnancy. */
function startsFor(input: VisitInput): LocalDate[] {
  const { baby, today } = input;
  const starts = cleanStarts(input.cycle.starts).filter((d) => d <= today);
  if (baby?.kind === 'born') return starts.filter((d) => d > baby.on);
  if (baby?.kind === 'expecting') {
    const last = starts[0];
    if (!last) return [];
    const fits = baby.due ? Math.abs(daysBetween(last, baby.due) - 280) <= DUE_SLACK : daysBetween(last, today) <= PREGNANT_MOST;
    return fits ? [last] : [];
  }
  // After a pregnancy that ended, the last date stands alone: a gap around it would say what she put away.
  return input.plan?.kind === 'ended' ? starts.slice(0, 1) : starts;
}

function periodFacts(starts: readonly LocalDate[], input: VisitInput): PeriodFacts | null {
  const shown = starts.slice(0, VISIT_PERIODS);
  const [last, ...before] = shown;
  if (!last) return null;
  const gaps = gapsOf(shown);
  const { periodDays } = input.cycle;
  return {
    last,
    daysAgo: daysBetween(last, input.today),
    before,
    apart: gaps.length > 0 ? { least: Math.min(...gaps), most: Math.max(...gaps) } : null,
    length: periodDays === PERIOD_DAYS.usual || input.baby?.kind === 'expecting' ? null : periodDays,
  };
}

const gapsOf = (starts: readonly LocalDate[]) => starts.slice(1).map((s, i) => daysBetween(s, starts[i]));

const BEFORE_DAYS = 7;
const TIMING_MIN = 3;

/** Whether a day was during a period, in the week before one, or neither. Null when the dates can't say. */
function partOfMonth(date: LocalDate, starts: readonly LocalDate[], length: number, periodDays: number): Timing | 'other' | null {
  const start = starts.find((s) => s <= date);
  const next = [...starts].reverse().find((s) => s > date);
  if (start && daysBetween(start, date) < periodDays) return 'during';
  if (next) return daysBetween(date, next) <= BEFORE_DAYS ? 'before' : start ? 'other' : null;
  if (!start) return null;
  const toNext = length - daysBetween(start, date);
  return Math.abs(toNext) <= BEFORE_DAYS ? 'before' : toNext > 0 ? 'other' : null;
}

/** Two days in three in one part of the month, unless that is mostly when she checks in anyway. */
function timingOf(dates: readonly LocalDate[], answered: readonly LocalDate[], when: (date: LocalDate) => Timing | 'other' | null): Timing | null {
  const placed = dates.map(when).filter((w) => w !== null);
  if (placed.length < TIMING_MIN) return null;
  const all = answered.map(when).filter((w) => w !== null);
  const share = (list: readonly (Timing | 'other')[], w: Timing) => list.filter((x) => x === w).length / Math.max(list.length, 1);
  return (['before', 'during'] as const).find((w) => share(placed, w) >= 2 / 3 && share(all, w) <= 1 / 2) ?? null;
}

const byDays = (order: readonly RowKey[]) => (a: VisitRow, b: VisitRow) => b.days - a.days || order.indexOf(a.key) - order.indexOf(b.key);

/** The body signs of the baby page that a doctor would want to hear about. */
const BABY_ROWS: Partial<Record<BabySign, RowKey>> = { queasy: 'queasy', heartburn: 'heartburn', backedUp: 'backedUp', headache: 'headache', swelling: 'swelling', sore: 'sore' };
const CYCLE_ROWS: Partial<Record<Symptom, RowKey>> = { heavy: 'heavy', cramps: 'cramps', bloating: 'bloating', headache: 'headache', tender: 'tender' };

/** Everything on the page that comes from her days. */
export function visitFacts(input: VisitInput): VisitFacts {
  const { today, cycle, baby, gentle } = input;
  const from = addDays(today, -VISIT_LOOK_DAYS + 1);
  const recent = <T extends { date: LocalDate }>(list: readonly T[]) => list.filter((d) => d.date >= from && d.date <= today);
  const starts = startsFor(input);
  const length = learnedCycleDays(starts) ?? clampCycleDays(cycle.cycleDays);
  const when = (date: LocalDate) => partOfMonth(date, starts, length, cycle.periodDays);

  // Each kind of day she noted, and what she noted on it.
  const tally = new Map<RowKey, Set<LocalDate>>();
  const add = (key: RowKey, date: LocalDate) => tally.set(key, (tally.get(key) ?? new Set()).add(date));
  const logs = baby?.kind === 'expecting' || gentle ? [] : recent(cycle.symptoms);
  const babyDays = baby ? recent(input.babyDays).filter((d) => baby.kind !== 'born' || d.date >= baby.on) : [];
  const changes = input.changes ? recent(input.changes.days) : [];
  const feels = recent(input.feels);
  for (const log of logs) {
    for (const kind of log.kinds) {
      const key = CYCLE_ROWS[kind];
      if (key) add(key, log.date);
      if (kind === 'tired') add('energy', log.date);
      if (kind === 'low_mood') add('mood', log.date);
    }
  }
  for (const day of babyDays) for (const sign of day.signs) if (BABY_ROWS[sign]) add(BABY_ROWS[sign], day.date);
  for (const day of changes) {
    if (day.flashes > 0) add('flashes', day.date);
    for (const sign of day.signs) add(sign, day.date);
  }
  for (const day of feels) for (const dim of DAY_ROWS) if (day[dim] <= 2) add(dim, day.date);

  const datesOf = (...lists: (readonly { date: LocalDate }[])[]) => [...new Set(lists.flat().map((d) => d.date))];
  const rows = (keys: readonly RowKey[], answered: (key: RowKey) => LocalDate[], timed: boolean): VisitRow[] =>
    keys
      .flatMap((key): VisitRow[] => {
        const dates = [...(tally.get(key) ?? [])];
        if (dates.length < (key === 'heavy' ? 1 : MIN_DAYS)) return [];
        const noted = answered(key);
        return [
          {
            key,
            days: dates.length,
            of: key === 'heavy' ? null : noted.length,
            timing: timed && key !== 'heavy' ? timingOf(dates, noted, when) : null,
            most: key === 'flashes' ? Math.max(...changes.map((d) => d.flashes)) : null,
          },
        ];
      })
      .sort(byDays(keys));

  const timed = starts.length > 0 && !gentle;
  const bodyDates = datesOf(logs, babyDays);
  // The cycle page asks about feeling tired and low too; sleep, stress and the tummy only come from the check-in.
  const checked = datesOf(logs, feels);
  const answered = (key: RowKey) => (key === 'energy' || key === 'mood' ? checked : datesOf(feels));

  const signs = rows(BODY_ROWS, () => bodyDates, timed);
  const changeRows = rows(CHANGE_ROWS, () => datesOf(changes), false);
  const days = rows(DAY_ROWS, answered, timed);
  const headNow = baby?.kind === 'expecting' && babyDays.some((d) => daysBetween(d.date, today) <= 2 && d.signs.some((s) => s === 'headache' || s === 'swelling'));
  const bled = input.plan?.kind !== 'ended' && !baby && bledAfterYear(starts, today);
  const facts: Omit<VisitFacts, 'ask'> = {
    from,
    to: today,
    stage: stageFacts(input),
    periods: periodFacts(starts, input),
    signs,
    changes: changeRows,
    triggers: changeRows.some((r) => r.key === 'flashes' || r.key === 'sweats') ? [...(input.changes?.goes ?? [])] : [],
    days,
    call: headNow ? 'head' : bled ? 'bled' : null,
  };
  return { ...facts, ask: questionsFrom(facts, input, starts) };
}

/** Whether there's anything on the page from her days yet. */
export function visitHasDays(facts: VisitFacts): boolean {
  return facts.stage !== null || facts.periods !== null || facts.signs.length + facts.changes.length + facts.days.length > 0;
}

/** The parts of the page that have something in them, so nothing empty is offered. */
export function partsWithData(facts: VisitFacts, name: string): VisitPart[] {
  const has: Record<VisitPart, boolean> = {
    name: name.trim() !== '',
    stage: facts.stage !== null,
    periods: facts.periods !== null,
    signs: facts.signs.length > 0,
    changes: facts.changes.length > 0,
    triggers: facts.triggers.length > 0,
    days: facts.days.length > 0,
  };
  return VISIT_PARTS.filter((p) => has[p]);
}

// ---------- questions

/** Questions that come from what she noted. */
const FROM_DAYS = ['bled', 'pressure', 'heavy', 'missing', 'shifting', 'close', 'far', 'uneven', 'flashes', 'cramps', 'headaches', 'moodBefore', 'mood', 'nausea', 'tired', 'sleep', 'stress', 'gut'] as const;
/** Questions for a pregnancy or a new baby. */
const FROM_STAGE = ['tests', 'safeMeds', 'nightCall', 'birth', 'healing', 'moving', 'feedMeds', 'feelings'] as const;
/** Good to ask at any visit. */
const ANY_TIME = ['screenings', 'results', 'comeBack'] as const;
export const QUESTIONS = [...FROM_DAYS, ...FROM_STAGE, ...ANY_TIME] as const;
export type QuestionKey = (typeof QUESTIONS)[number];

/** Three is what doctors suggest bringing, so three from her days are on the page to start with. */
export const QUESTIONS_PICKED = 3;

const often = (row: VisitRow | undefined) => row !== undefined && row.of !== null && row.days >= OFTEN && row.days / row.of >= OFTEN_SHARE;

/** Between 21 and 35 days is typical for an adult (ACOG). */
const GAP_TYPICAL = { min: 21, max: 35 };
/** Longer than this is as likely a date she didn't note. */
const GAP_MOST = 90;
/** The shortest and longest this far apart is uneven. */
const UNEVEN_DAYS = 10;
/** Three months without a period (when she isn't pregnant) is one to bring up (ACOG). */
const MISSING_DAYS = 90;

function periodQuestion(input: VisitInput, starts: readonly LocalDate[]): QuestionKey | null {
  const last = starts[0];
  if (!last || !input.cycle.on || input.gentle || input.baby || input.plan?.kind === 'ended') return null;
  const gaps = gapsOf(starts.slice(0, VISIT_PERIODS)).filter((g) => g <= GAP_MOST);
  const missing = daysBetween(last, input.today) >= MISSING_DAYS;
  const close = gaps.filter((g) => g < GAP_TYPICAL.min).length >= 2;
  const far = gaps.filter((g) => g > GAP_TYPICAL.max).length >= 2;
  const uneven = gaps.length >= 3 && Math.max(...gaps) - Math.min(...gaps) >= UNEVEN_DAYS;
  // A year without one has its own name, and isn't a change to ask about anymore.
  if (input.changes) return daysBetween(last, input.today) < MENOPAUSE_DAYS && (missing || close || far || uneven) ? 'shifting' : null;
  return missing ? 'missing' : close ? 'close' : far ? 'far' : uneven ? 'uneven' : null;
}

function questionsFrom(facts: Omit<VisitFacts, 'ask'>, input: VisitInput, starts: readonly LocalDate[]): QuestionKey[] {
  const row = (key: RowKey) => [...facts.signs, ...facts.changes, ...facts.days].find((r) => r.key === key);
  const ask = new Set<QuestionKey>();
  const mood = row('mood');
  const expecting = facts.stage?.kind === 'expecting';
  const born = facts.stage?.kind === 'born';
  if (facts.call === 'bled') ask.add('bled');
  if (expecting && (row('headache') || row('swelling'))) ask.add('pressure');
  if ((row('heavy')?.days ?? 0) >= MIN_DAYS) ask.add('heavy');
  const period = facts.call === 'bled' ? null : periodQuestion(input, starts);
  if (period) ask.add(period);
  const hotWeek = input.changes ? input.changes.days.filter((d) => isHotDay(d) && daysBetween(d.date, input.today) < 7 && d.date <= input.today).length : 0;
  if (hotWeek >= OFTEN_DAYS || often(row('flashes')) || often(row('sweats'))) ask.add('flashes');
  if (often(row('cramps'))) ask.add('cramps');
  if (row('headache')?.timing) ask.add('headaches');
  if (mood?.timing === 'before') ask.add('moodBefore');
  else if (often(mood) && !born) ask.add('mood');
  if (often(row('queasy'))) ask.add('nausea');
  if (often(row('energy'))) ask.add('tired');
  // With a new baby, everyone knows what is behind it.
  if (often(row('sleep')) && !born) ask.add('sleep');
  if (often(row('calm'))) ask.add('stress');
  if (often(row('gut'))) ask.add('gut');
  // Feeling low after a birth is asked about first, and as what it is.
  return [...(born && often(mood) ? (['feelings'] as const) : []), ...FROM_DAYS.filter((q) => ask.has(q))];
}

const NEW_BABY_DAYS = 12 * 7;

/** What to ask at this point of a pregnancy, or with a new baby. */
function stageQuestions(stage: StageFacts | null): QuestionKey[] {
  if (stage?.kind === 'expecting') return ['tests', 'safeMeds', 'nightCall', ...(stage.week !== null && stage.week >= 28 ? (['birth'] as const) : [])];
  if (stage?.kind === 'born') return [...(stage.days < NEW_BABY_DAYS ? (['healing', 'moving'] as const) : []), ...(stage.feeding ? (['feedMeds'] as const) : []), 'feelings'];
  return stage ? ['safeMeds'] : [];
}

/** The questions on the page: the ones she tapped, or the first few from her days until she has. */
export function pickedQuestions(facts: VisitFacts, prefs: Pick<VisitPrefs, 'picked'>): QuestionKey[] {
  return prefs.picked ?? facts.ask.slice(0, QUESTIONS_PICKED);
}

/** The questions to tap: from her days, for where she is, then the ones that fit any visit. Anything on the page stays in the list. */
export function offeredQuestions(facts: VisitFacts, prefs: Pick<VisitPrefs, 'picked'>): QuestionKey[] {
  const fits = [...new Set([...facts.ask, ...stageQuestions(facts.stage), ...ANY_TIME])];
  return [...pickedQuestions(facts, prefs).filter((q) => !fits.includes(q)), ...fits];
}

// ---------- what she adds, kept on the phone

export const MAIN_MAX_CHARS = 200;
export const CARE_MAX_CHARS = 500;
export const QUESTION_MAX_CHARS = 160;
export const OWN_QUESTIONS_MAX = 8;

export interface VisitPrefs {
  /** What she wants help with most, in her words. */
  main: string;
  /** Medicines, vitamins and allergies, in her words. */
  care: string;
  /** Her own questions. */
  own: string[];
  /** The built-in questions she tapped, in that order. Null until she taps one. */
  picked: QuestionKey[] | null;
  /** Parts she took off the page. */
  out: VisitPart[];
  /** The page's language, when it isn't the app's. */
  language: 'en' | 'es' | null;
}

export const EMPTY_VISIT_PREFS: VisitPrefs = { main: '', care: '', own: [], picked: null, out: [], language: null };

/** Read back from storage; anything odd falls back to nothing. */
export function cleanVisitPrefs(raw: unknown): VisitPrefs {
  if (!raw || typeof raw !== 'object') return EMPTY_VISIT_PREFS;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  return {
    main: text(r.main, MAIN_MAX_CHARS),
    care: text(r.care, CARE_MAX_CHARS),
    own: [...new Set(list(r.own).map((q) => text(q, QUESTION_MAX_CHARS).trim()))].filter((q) => q !== '').slice(0, OWN_QUESTIONS_MAX),
    picked: Array.isArray(r.picked) ? [...new Set(r.picked)].filter((q): q is QuestionKey => (QUESTIONS as readonly unknown[]).includes(q)) : null,
    out: VISIT_PARTS.filter((p) => list(r.out).includes(p)),
    language: r.language === 'en' || r.language === 'es' ? r.language : null,
  };
}

// ---------- Coach

const DOC = "(?:doctor|dr|gyno|gyn|gynecologist|gynaecologist|ob|obgyn|ob[-/ ]gyn|obstetrician|midwife|pcp|physician|specialist|endocrinologist)";
const VISIT_WORDS: readonly RegExp[] = [
  new RegExp(`\\b${DOC}(?:'?s)? (?:appointment|appt|visit|check[- ]?up)\\b`),
  new RegExp(`\\b(?:appointment|appt|check[- ]?up) (?:with|at) (?:my |the |a |an |our )?(?:new )?${DOC}\\b`),
  new RegExp(`\\b(?:seeing|going to see|about to see|i see|visiting|meeting(?: with)?) (?:my|the|our|a new) (?:new )?${DOC}\\b`),
  new RegExp(`\\b(?:what|which|how|questions?|help me)\\b.{0,24}\\b(?:ask|asking|tell|talk to|say to|bring to|for) (?:my|the|a|an) (?:new )?${DOC}\\b`),
  spanishStems(
    'cita m[eé]dica|consulta m[eé]dica|(?:cita|consulta|chequeo) (?:con|en) (?:el |la |mi |una? )?(?:m[eé]dic|doctor|ginec|parter|obstetr|cl[ií]nica)|(?:veo|ver[eé]|voy a ver|voy a ir|voy) (?:al?|con) (?:el |la |mi )?(?:m[eé]dic|doctor|ginec|parter|obstetr)|qu[eé] (?:le )?(?:pregunto|pregunt|digo|debo pregunt|puedo pregunt|debo decir)[a-z]* (?:al?|con) (?:el |la |mi )?(?:m[eé]dic|doctor|ginec|parter|obstetr)',
  ),
];
/** Someone else's appointment. */
const NOT_HERS = /\bmy (?:\w+ )?(?:son|daughter|kid|kids|child|children|baby|toddler|husband|wife|partner|boyfriend|girlfriend|mom|mum|dad|mother|father|sister|brother|friend|dog|cat) (?:has|had|is|gets|needs|sees)\b|\b(?:son|daughter|kid|kids|child|children|baby|toddler|husband|wife|partner|boyfriend|girlfriend|mom|mum|dad|mother|father|dog|cat)(?:'s|s'|s)? (?:doctor|dr|appointment|appt|check[- ]?up)\b|\b(?:hij[oa]|beb[eé]|espos[oa]|mam[aá]|pap[aá]|perr[oa]|gat[oa])s?\b/;

/** Whether a message to Coach is about a doctor's visit of hers ("I'm seeing my gyno Friday, what do I ask?"). */
export function asksAboutVisit(text: string): boolean {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ');
  return !NOT_HERS.test(t) && VISIT_WORDS.some((w) => w.test(t));
}
