// Stage 47: cycle-aware mode. From the days a period started, the app works
// out where someone is in their cycle (period, follicular, ovulation, luteal),
// when the next period is likely, and which foods and moves suit each phase.
// It's an estimate from dates, never a diagnosis, and never for birth control
// or planning a pregnancy. Hunger running higher before a period is treated as
// normal and fed, never fought. All of it stays on the phone.

import { spanishStems } from './spanishWords.ts';
import { mentionsFood } from './coachMemory.ts';
import { addDays, dayNumber, daysBetween } from './days.ts';
import { mineralFoodsToAdd } from './nutrients.ts';
import { dishesWithFoods, foodScore, type Recipe, type RecipePrefs } from './recipes.ts';
import { REMINDER_ID_PREFIX } from './reminders.ts';
import type { LocalDate } from './types.ts';

export const CYCLE_PHASES = ['period', 'follicular', 'ovulation', 'luteal'] as const;
export type CyclePhase = (typeof CYCLE_PHASES)[number];

/** Cycle length in days: the first day of one period to the first day of the next. */
export const CYCLE_DAYS = { min: 21, max: 45, usual: 28 } as const;
/** Period length in days. */
export const PERIOD_DAYS = { min: 2, max: 10, usual: 5 } as const;
/** The luteal phase is the steadiest part of a cycle: about 14 days before the next period. */
export const LUTEAL_DAYS = 14;
/** Period starts kept on the phone (about a year). */
export const STARTS_KEPT = 13;
/** Past this many days since the last start, the app asks for a fresh date instead of guessing. */
export const STALE_AFTER_DAYS = 90;
/** A period this many days past due is "very late" (worth a word with a doctor). */
export const VERY_LATE_DAYS = 7;
/** How many past cycles the learned length averages. */
const LEARN_FROM = 6;
/** Gaps between starts outside this range are a missed log or a typo, not a cycle. */
const GAP = { min: 15, max: 60 } as const;

/** How someone feels today. An empty check means all good. A heavy flow is only asked about during a period. */
export const SYMPTOMS = ['heavy', 'cramps', 'bloating', 'cravings', 'low_mood', 'headache', 'tired', 'tender'] as const;
export type Symptom = (typeof SYMPTOMS)[number];
/**
 * What the daily check-in asks about while the cycle is followed. Mood, energy
 * and cravings have questions of their own there, so nothing is asked twice.
 */
export const BODY_SIGNS = ['heavy', 'cramps', 'bloating', 'headache', 'tender'] as const satisfies readonly Symptom[];
export type BodySign = (typeof BODY_SIGNS)[number];
/** Symptom checks kept on the phone. */
export const SYMPTOM_KEEP_DAYS = 60;
/** A symptom needs this many days in one phase before the app calls it a pattern. */
export const PATTERN_MIN_DAYS = 3;

const clamp = (n: number, min: number, max: number, usual: number) => (Number.isFinite(n) ? Math.min(Math.max(Math.round(n), min), max) : usual);
export const clampCycleDays = (n: number) => clamp(n, CYCLE_DAYS.min, CYCLE_DAYS.max, CYCLE_DAYS.usual);
export const clampPeriodDays = (n: number) => clamp(n, PERIOD_DAYS.min, PERIOD_DAYS.max, PERIOD_DAYS.usual);

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Starts newest first, one per day, at most STARTS_KEPT. */
export function cleanStarts(raw: unknown): LocalDate[] {
  const dates = (Array.isArray(raw) ? raw : []).filter(isDate);
  return [...new Set(dates)].sort((a, b) => b.localeCompare(a)).slice(0, STARTS_KEPT);
}

/** The usual cycle length from the logged starts (the last six sensible gaps), or null with fewer than two starts. */
export function learnedCycleDays(starts: readonly LocalDate[]): number | null {
  const sorted = cleanStarts(starts);
  const gaps: number[] = [];
  for (let i = 0; i < sorted.length - 1 && gaps.length < LEARN_FROM; i++) {
    const gap = daysBetween(sorted[i + 1], sorted[i]);
    if (gap >= GAP.min && gap <= GAP.max) gaps.push(gap);
  }
  if (gaps.length === 0) return null;
  return clampCycleDays(gaps.reduce((n, g) => n + g, 0) / gaps.length);
}

/** Which phase a cycle day (1 is the first day of a period) falls in. */
export function phaseFor(day: number, length: number, periodDays: number): CyclePhase {
  const ovulation = Math.max(length - LUTEAL_DAYS, periodDays + 2);
  if (day <= periodDays) return 'period';
  if (day < ovulation - 1) return 'follicular';
  if (day <= ovulation + 1) return 'ovulation';
  return 'luteal';
}

export interface PhaseSpan {
  phase: CyclePhase;
  /** First and last cycle day of the phase (1-based, inclusive). */
  from: number;
  to: number;
}

/** The phases around one cycle, in order (a phase too short to have a day is left out). */
export function phaseSpans(length: number, periodDays: number): PhaseSpan[] {
  const spans: PhaseSpan[] = [];
  for (let day = 1; day <= length; day++) {
    const phase = phaseFor(day, length, periodDays);
    const last = spans[spans.length - 1];
    if (last && last.phase === phase) last.to = day;
    else spans.push({ phase, from: day, to: day });
  }
  return spans;
}

export interface CycleNow {
  /** Cycle day, 1 on the first day of the last period. */
  day: number;
  phase: CyclePhase;
  /** The cycle length used: learned from the dates when it can be, or the one they set. */
  length: number;
  learned: boolean;
  periodDays: number;
  lastStart: LocalDate;
  /** When the next period is likely to start, and how many days until then (0 or less: due now or late). */
  nextStart: LocalDate;
  daysToNext: number;
  /** Past the usual length, and well past it. */
  late: boolean;
  veryLate: boolean;
  spans: PhaseSpan[];
}

export function cycleNow(input: { starts: readonly LocalDate[]; cycleDays: number; periodDays: number; today: LocalDate }): CycleNow | null {
  const starts = cleanStarts(input.starts).filter((d) => d <= input.today);
  const lastStart = starts[0];
  if (!lastStart) return null;
  const day = daysBetween(lastStart, input.today) + 1;
  if (day > STALE_AFTER_DAYS) return null;
  const learned = learnedCycleDays(starts);
  const length = learned ?? clampCycleDays(input.cycleDays);
  const periodDays = Math.min(clampPeriodDays(input.periodDays), length - LUTEAL_DAYS);
  const nextStart = addDays(lastStart, length);
  const late = day > length;
  return {
    day,
    phase: late ? 'luteal' : phaseFor(day, length, periodDays),
    length,
    learned: learned !== null,
    periodDays,
    lastStart,
    nextStart,
    daysToNext: daysBetween(input.today, nextStart),
    late,
    veryLate: day > length + VERY_LATE_DAYS,
    spans: phaseSpans(length, periodDays),
  };
}

/** Days before a likely period when the app starts helping someone get ready for it. */
export const READY_DAYS = 3;
/** From this many days before, the daily check-in can say a period started. */
const START_ASK_DAYS = 5;

/** The period is close: a few days away, or due and not very late. */
export function periodSoon(now: CycleNow): boolean {
  return now.phase === 'luteal' && now.daysToNext <= READY_DAYS && !now.veryLate;
}

/** Whether the daily check-in offers "My period started". */
export function canStart(now: CycleNow): boolean {
  return now.phase === 'luteal' && now.daysToNext <= START_ASK_DAYS;
}

/** What of their body the check-in asks about today. `started`: they just said a period began. */
export function signsToAsk(now: CycleNow, started = false): BodySign[] {
  const bleeding = started || (now.phase === 'period' && !now.late);
  return BODY_SIGNS.filter((s) => s !== 'heavy' || bleeding);
}

/** The two parts of a month that ask something of a plate: iron while bleeding, and more to eat in the week before. */
export type MonthNeed = 'period' | 'before';
const BEFORE_DAYS = 7;

export function monthNeed(now: CycleNow): MonthNeed | null {
  if (now.phase === 'period' && !now.late) return 'period';
  return now.phase === 'luteal' && now.daysToNext <= BEFORE_DAYS && !now.veryLate ? 'before' : null;
}

/** Days before a likely period that the phone note comes, and when (app-day minutes). */
export const NOTE_DAYS_BEFORE = 2;
export const NOTE_MINUTES = 10 * 60;

/** The note's id says nothing about what it's for: it sits in the phone's own list of notes. */
const NOTE_TAG = '-note';

export function monthNoteId(date: LocalDate): string {
  return `${REMINDER_ID_PREFIX}${date}${NOTE_TAG}`;
}

export function isMonthNoteId(id: string): boolean {
  return id.startsWith(REMINDER_ID_PREFIX) && id.endsWith(NOTE_TAG);
}

/** The day of the next phone note: this cycle's, or the next one's once that has passed. */
export function noteDay(now: CycleNow, today: LocalDate, minutes: number): LocalDate {
  const first = addDays(now.nextStart, -NOTE_DAYS_BEFORE);
  const past = first < today || (first === today && minutes >= NOTE_MINUTES);
  return past ? addDays(first, now.length) : first;
}

/** The phase on each of the next days, today first (none while a period is late: it can't be known). */
export function phasesAhead(now: CycleNow, today: LocalDate, days = 14): { date: LocalDate; phase: CyclePhase; day: number }[] {
  if (now.late) return [];
  return Array.from({ length: days }, (_, i) => {
    const day = ((now.day - 1 + i) % now.length) + 1;
    return { date: addDays(today, i), phase: phaseFor(day, now.length, now.periodDays), day };
  });
}

/** The cycle lengths between logged starts, newest first (for the history list). */
export function cycleHistory(starts: readonly LocalDate[]): { start: LocalDate; days: number | null }[] {
  const sorted = cleanStarts(starts);
  return sorted.map((start, i) => ({ start, days: i === 0 ? null : daysBetween(start, sorted[i - 1]) }));
}

// ---------------------------------------------------------------- symptoms

export interface SymptomLog {
  date: LocalDate;
  /** Empty: all good. */
  kinds: Symptom[];
}

export function cleanSymptomLog(raw: unknown): SymptomLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kinds = r.kinds;
  if (!isDate(r.date) || !Array.isArray(kinds)) return null;
  return { date: r.date, kinds: SYMPTOMS.filter((k) => kinds.includes(k)) };
}

/** One check a day (a new one replaces it), newest first, the last 60 days. */
export function withSymptoms(logs: readonly SymptomLog[], log: SymptomLog, keepFrom: LocalDate): SymptomLog[] {
  return [{ date: log.date, kinds: SYMPTOMS.filter((k) => log.kinds.includes(k)) }, ...logs.filter((l) => l.date !== log.date)]
    .filter((l) => l.date >= keepFrom)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Something nice to have at home before a period, in English and Spanish. */
export interface ReadyItem {
  key: string;
  en: string;
  es: string;
}

/** Not on a quick list: liver, lamb and shellfish aren't what someone picks up on the way home. */
const NOT_QUICK = ['liver', 'lamb', 'clams'];
/** Not for anyone eating keto, and neither is sweet fruit. */
const STARCHY = ['beans', 'lentils', 'chickpeas', 'cereal', 'quinoa'];
const COMFORTS: readonly ReadyItem[] = [
  { key: 'oranges', en: 'Oranges', es: 'Naranjas' },
  { key: 'bananas', en: 'Bananas', es: 'Plátanos' },
  { key: 'dark-chocolate', en: 'Dark chocolate', es: 'Chocolate amargo' },
];
const LOW_CARB_COMFORTS: readonly ReadyItem[] = [{ key: 'strawberries', en: 'Strawberries', es: 'Fresas' }, COMFORTS[2]];
const SUPPLIES: ReadyItem = { key: 'pads', en: 'Pads or tampons', es: 'Toallas o tampones' };

/**
 * The get-ready list: two iron foods that suit how they eat (new ones each
 * cycle), vitamin C to go with them, something soft, something nice, and pads.
 */
export function readyList(prefs: Pick<RecipePrefs, 'diet' | 'avoid' | 'practices' | 'leaveOut' | 'expecting'>, now: Pick<CycleNow, 'lastStart'>): ReadyItem[] {
  const lowCarb = prefs.practices?.some((p) => p === 'keto' || p === 'low_carb') ?? false;
  // A turn for each cycle: they're all at least 21 days long.
  const iron = mineralFoodsToAdd('iron', [], prefs, Math.floor(dayNumber(now.lastStart) / 21), 24).filter((f) => !NOT_QUICK.includes(f.key) && !(lowCarb && STARCHY.includes(f.key)));
  const comforts = (lowCarb ? LOW_CARB_COMFORTS : COMFORTS).filter((c) => !(c.key === 'dark-chocolate' && (prefs.avoid.includes('dairy') || prefs.diet === 'vegan')) && !(prefs.leaveOut ?? []).some((food) => mentionsFood(`${c.en} ${c.es}`, food)));
  return [...iron.slice(0, 2).map(({ key, en, es }) => ({ key, en, es })), ...comforts, SUPPLIES];
}

/** What the daily check-in already knows about a day: a low answer for energy or mood, and a craving. */
export interface FeltDay {
  date: LocalDate;
  energy: number;
  mood: number;
  craving: string | null;
}

/**
 * The checks with the daily check-in's answers read in, so a pattern can find
 * "tired before a period" without asking twice. Only used on the phone: Coach
 * is told what was tapped here, never those answers.
 */
export function withFelt(logs: readonly SymptomLog[], days: readonly FeltDay[]): SymptomLog[] {
  const byDate = new Map<LocalDate, Set<Symptom>>(logs.map((l) => [l.date, new Set(l.kinds)]));
  for (const d of days) {
    const kinds = byDate.get(d.date) ?? new Set<Symptom>();
    if (d.energy <= 2) kinds.add('tired');
    if (d.mood <= 2) kinds.add('low_mood');
    // Something fresh isn't the craving a period brings.
    if (d.craving !== null && d.craving !== 'fresh') kinds.add('cravings');
    byDate.set(d.date, kinds);
  }
  return [...byDate].map(([date, kinds]) => ({ date, kinds: SYMPTOMS.filter((k) => kinds.has(k)) })).sort((a, b) => b.date.localeCompare(a.date));
}

/** What the daily check-in heard, kept next to anything tapped on the cycle page that day. */
export function withSigns(kinds: readonly Symptom[], signs: readonly BodySign[]): Symptom[] {
  const other = kinds.filter((k) => !(BODY_SIGNS as readonly Symptom[]).includes(k));
  return SYMPTOMS.filter((k) => other.includes(k) || (signs as readonly Symptom[]).includes(k));
}

/** The symptom that comes up most in one phase, once it has come up there on 3 days or more. */
export function symptomPattern(
  logs: readonly SymptomLog[],
  starts: readonly LocalDate[],
  cycleDays: number,
  periodDays: number,
): { kind: Symptom; phase: CyclePhase; days: number } | null {
  const sorted = cleanStarts(starts);
  const length = learnedCycleDays(sorted) ?? clampCycleDays(cycleDays);
  const period = Math.min(clampPeriodDays(periodDays), length - LUTEAL_DAYS);
  const tally = new Map<string, { kind: Symptom; phase: CyclePhase; days: number }>();
  for (const log of logs) {
    const start = sorted.find((s) => s <= log.date);
    if (!start) continue;
    const day = daysBetween(start, log.date) + 1;
    if (day > length + VERY_LATE_DAYS) continue;
    const phase = day > length ? 'luteal' : phaseFor(day, length, period);
    for (const kind of log.kinds) {
      // Only asked about during a period, so "mostly in your period" would say nothing.
      if (kind === 'heavy') continue;
      const key = `${kind}:${phase}`;
      const now = tally.get(key) ?? { kind, phase, days: 0 };
      tally.set(key, { ...now, days: now.days + 1 });
    }
  }
  const best = [...tally.values()].sort((a, b) => b.days - a.days || SYMPTOMS.indexOf(a.kind) - SYMPTOMS.indexOf(b.kind))[0];
  return best && best.days >= PATTERN_MIN_DAYS ? best : null;
}

// ---------------------------------------------------------------- foods for each phase

/** Foods that carry what each phase asks for most. */
export const PHASE_FOODS: Record<CyclePhase, readonly string[]> = {
  // Iron, with vitamin C to help take it up.
  period: ['spinach', 'lentil', 'beef', 'steak', 'bean', 'chickpea', 'tofu', 'kale', 'egg', 'salmon', 'tuna', 'sardine', 'turkey', 'pumpkin seed', 'edamame', 'pepper', 'orange', 'lemon', 'lime', 'tomato', 'broccoli'],
  // Protein and fresh produce while energy climbs.
  follicular: ['egg', 'chicken', 'salmon', 'yogurt', 'tofu', 'berr', 'broccoli', 'kimchi', 'sauerkraut', 'spinach', 'tuna', 'cottage cheese'],
  // Fiber, color and healthy fats.
  ovulation: ['berr', 'salmon', 'avocado', 'broccoli', 'spinach', 'quinoa', 'tomato', 'pepper', 'chia', 'flax', 'bean', 'lentil'],
  // Magnesium and slow carbs for higher hunger.
  luteal: ['oat', 'sweet potato', 'quinoa', 'brown rice', 'pumpkin seed', 'dark chocolate', 'cocoa', 'almond', 'banana', 'bean', 'lentil', 'avocado', 'salmon', 'walnut', 'chickpea'],
};

/** How many of a phase's foods a dish has. */
export function phaseScore(recipe: Pick<Recipe, 'name' | 'ingredients'>, phase: CyclePhase): number {
  return foodScore(recipe, PHASE_FOODS[phase]);
}

/** Dishes for this meal with the most of the phase's foods, protein breaking ties. */
export function phaseDishes(phase: CyclePhase, meal: Recipe['meal'], prefs: RecipePrefs | undefined, count = 3): Recipe[] {
  return dishesWithFoods(PHASE_FOODS[phase], meal, prefs, count);
}

// ---------------------------------------------------------------- Coach

/** What Coach is told when it's asked something (only while the mode is on): the phase, the day and today's check. */
export interface CoachCycle {
  phase: CyclePhase;
  day: number;
  late: boolean;
  symptoms: Symptom[];
}

export function cleanCycle(raw: unknown): CoachCycle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.phase !== 'string' || !(CYCLE_PHASES as readonly string[]).includes(r.phase)) return null;
  const day = typeof r.day === 'number' && Number.isInteger(r.day) && r.day >= 1 && r.day <= STALE_AFTER_DAYS ? r.day : null;
  if (day === null) return null;
  const symptoms = Array.isArray(r.symptoms) ? SYMPTOMS.filter((k) => (r.symptoms as unknown[]).includes(k)) : [];
  return { phase: r.phase as CyclePhase, day, late: r.late === true, symptoms };
}

const SYMPTOM_WORDS: readonly [Symptom, RegExp][] = [
  ['cramps', /\b(cramp\w*|period pain)\b/i],
  ['bloating', /\b(bloat\w*)\b/i],
  ['headache', /\b(headaches?|migraines?)\b/i],
  ['low_mood', /\b(pms|moody|low mood|irritable|weepy)\b/i],
  ['tender', /\b(tender|sore (breasts?|boobs?|chest))\b/i],
  // Stage 53: the same in Spanish.
  ['cramps', spanishStems('c[oó]lico|calambre|dolor de regla|dolor menstrual|dolor de periodo|dolor de per[ií]odo')],
  ['bloating', spanishStems('inflamad|hinchad|distensi[oó]n|inflamaci[oó]n')],
  ['headache', spanishStems('dolor de cabeza|migra[ñn]a|jaqueca')],
  ['low_mood', spanishStems('spm|de malas|irritable|bajo [aá]nimo|[aá]nimo bajo|sensible|chillona|llorona')],
  ['tender', spanishStems('senos sensibles|pechos sensibles|me duelen los (?:senos|pechos)|sensibilidad en los (?:senos|pechos)')],
];

/** The symptom a message is about, if any (for the built-in coach, with the mode on). */
export function symptomIn(text: string): Symptom | null {
  const t = text.toLowerCase().replace(/[’]/g, "'");
  return SYMPTOM_WORDS.find(([, re]) => re.test(t))?.[0] ?? null;
}

/** A reply that reads the cycle as fertility or birth control advice, which Coach never gives. */
export const FERTILITY_TALK =
  /\b(fertile (window|days?)|most fertile|(you['’]re|you are|you['’]ll be) fertile|safe days?|(can['’]t|cannot|won['’]t) get pregnant|chances? of (getting )?pregnant)\b|d[ií]as? f[eé]rtil(es)?|ventana f[eé]rtil|m[aá]s f[eé]rtil|(est[aá]s|estar[aá]s|eres) f[eé]rtil|d[ií]as? seguros?|no (puedes|podr[aá]s|vas a) (quedar|salir) embarazada|probabilidad(es)? de (quedar|salir) embarazada/i;
