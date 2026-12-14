// Stage 46: the GLP-1 companion. For people taking a GLP-1 medicine (a weekly
// shot or a daily pill). Net AI never gives dose, timing or medicine advice: it
// only helps with what is on the plate. The daily shield has four parts that
// matter most while appetite is low: protein (to keep muscle), water, fiber, and
// three small meals (enough food, little and often). Nothing here rewards eating
// less, and all of it stays on the phone.

import { spanishStems } from './spanishWords.ts';
import { addDays, isoWeekday } from './days.ts';
import { type Recipe, type RecipePrefs, recipesFor } from './recipes.ts';
import type { LocalDate } from './types.ts';

export const GLP1_FORMS = ['weekly', 'daily'] as const;
export type Glp1Form = (typeof GLP1_FORMS)[number];

/** How the tummy feels today. An empty check means all good. */
export const TUMMY_KINDS = ['nausea', 'full_fast', 'heartburn', 'constipation', 'low_appetite', 'tired'] as const;
export type TummyKind = (typeof TUMMY_KINDS)[number];

export const SHIELD_PARTS = ['protein', 'water', 'fiber', 'meals'] as const;
export type ShieldPart = (typeof SHIELD_PARTS)[number];

/** Three small meals beat one big one. */
export const SHIELD_MEALS = 3;
/** Strength moves a week that help keep muscle. */
export const STRENGTH_A_WEEK = 2;
/** Tummy checks kept on the phone. */
export const TUMMY_KEEP_DAYS = 30;
/** "Small plate, big protein": at least this much of a dish's energy from protein. */
export const DENSE_PROTEIN_SHARE = 0.3;

export interface ShieldInput {
  proteinG: number;
  proteinTargetG: number;
  waterGlasses: number;
  waterTarget: number;
  fiberG: number;
  fiberTargetG: number;
  meals: number;
}

export interface Shield {
  /** How full each part is, 0 to 1. */
  parts: Record<ShieldPart, number>;
  /** The parts done today, in order. */
  done: ShieldPart[];
  /** All four: the shield is up. */
  full: boolean;
}

const fill = (n: number, of: number) => (of > 0 ? Math.max(0, Math.min(1, n / of)) : 0);

export function shieldFor(input: ShieldInput): Shield {
  const parts: Record<ShieldPart, number> = {
    protein: fill(input.proteinG, input.proteinTargetG),
    water: fill(input.waterGlasses, input.waterTarget),
    fiber: fill(input.fiberG, input.fiberTargetG),
    meals: fill(input.meals, SHIELD_MEALS),
  };
  const done = SHIELD_PARTS.filter((p) => parts[p] >= 1);
  return { parts, done, full: done.length === SHIELD_PARTS.length };
}

/** Days since the weekly shot (0 on shot day, up to 6). shotDay is 1 (Monday) to 7 (Sunday). */
export function daysSinceShot(today: LocalDate, shotDay: number): number {
  return (((isoWeekday(today) - shotDay) % 7) + 7) % 7;
}

/** The note for today: shot day, the day or two after (when appetite often dips), later in the week, or a daily pill. */
export type DayNote = 'shot' | 'after' | 'later' | 'daily';

export function dayNote(form: Glp1Form | null, shotDay: number | null, today: LocalDate): DayNote | null {
  if (form === 'daily') return 'daily';
  if (form !== 'weekly' || shotDay === null) return null;
  const since = daysSinceShot(today, shotDay);
  return since === 0 ? 'shot' : since <= 2 ? 'after' : 'later';
}

/** The next shot day on or after today. */
export function nextShotDate(today: LocalDate, shotDay: number): LocalDate {
  const since = daysSinceShot(today, shotDay);
  return since === 0 ? today : addDays(today, 7 - since);
}

export interface TummyLog {
  date: LocalDate;
  /** Empty: all good. */
  kinds: TummyKind[];
}

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function cleanTummyLog(raw: unknown): TummyLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const kinds = r.kinds;
  if (!isDate(r.date) || !Array.isArray(kinds)) return null;
  return { date: r.date, kinds: TUMMY_KINDS.filter((k) => kinds.includes(k)) };
}

/** One tummy check a day (a new one replaces it), newest first, the last 30 days. */
export function withTummy(logs: readonly TummyLog[], log: TummyLog, keepFrom: LocalDate): TummyLog[] {
  return [{ date: log.date, kinds: TUMMY_KINDS.filter((k) => log.kinds.includes(k)) }, ...logs.filter((l) => l.date !== log.date)]
    .filter((l) => l.date >= keepFrom)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** How often each feeling came up in a stretch of days, most common first (for the companion's week). */
export function tummyWeek(logs: readonly TummyLog[], from: LocalDate, to: LocalDate): { checked: number; good: number; kinds: { kind: TummyKind; days: number }[] } {
  const inRange = logs.filter((l) => l.date >= from && l.date <= to);
  const kinds = TUMMY_KINDS.map((kind) => ({ kind, days: inRange.filter((l) => l.kinds.includes(kind)).length }))
    .filter((k) => k.days > 0)
    .sort((a, b) => b.days - a.days);
  return { checked: inRange.length, good: inRange.filter((l) => l.kinds.length === 0).length, kinds };
}

/** The share of a dish's energy that comes from protein. */
export function proteinShare(r: Pick<Recipe, 'proteinG' | 'calories'>): number {
  return r.calories > 0 ? (r.proteinG * 4) / r.calories : 0;
}

/**
 * "Small plate, big protein": dishes for this meal that pack the most protein
 * into the least food. When none of the dishes that fit them reach the bar
 * (some plant-based lunches), the densest of them still lead.
 */
export function smallPlates(meal: Recipe['meal'], prefs: RecipePrefs | undefined, count = 3): Recipe[] {
  const densest = recipesFor(meal, prefs).sort((a, b) => proteinShare(b) - proteinShare(a) || a.calories - b.calories);
  const dense = densest.filter((r) => proteinShare(r) >= DENSE_PROTEIN_SHARE);
  return (dense.length > 0 ? dense : densest).slice(0, count);
}

/** Days in the stretch the shield went up (recorded on the phone as it happens). */
export function shieldDaysIn(days: readonly LocalDate[], from: LocalDate, to: LocalDate): LocalDate[] {
  return days.filter((d) => d >= from && d <= to);
}

/** What Coach is told: how they take it and where in the week they are, and today's tummy check. Never a dose. */
export interface CoachGlp1 {
  form: Glp1Form;
  /** Days since the weekly shot (0 to 6); null for a daily pill or when the day isn't set. */
  dayAfterShot: number | null;
  /** Today's tummy check (empty: all good, or not checked). */
  tummy: TummyKind[];
}

export function cleanGlp1(raw: unknown): CoachGlp1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.form !== 'string' || !(GLP1_FORMS as readonly string[]).includes(r.form)) return null;
  const form = r.form as Glp1Form;
  const day = typeof r.dayAfterShot === 'number' && Number.isInteger(r.dayAfterShot) && r.dayAfterShot >= 0 && r.dayAfterShot <= 6 ? r.dayAfterShot : null;
  const tummy = Array.isArray(r.tummy) ? TUMMY_KINDS.filter((k) => (r.tummy as unknown[]).includes(k)) : [];
  return { form, dayAfterShot: form === 'weekly' ? day : null, tummy };
}

/** Dose or medicine instructions a reply must never give: amounts, or changing, skipping or timing the medicine. */
export const DOSE_TALK =
  /\b\d+(\.\d+)?\s?(mg|milligrams?|units?|miligramos?|unidades?)(?![a-záéíóúñü])|\b(increase|raise|lower|reduce|decrease|skip|double|split|stop|pause|change|adjust|up|move|delay)\s+(your|the|a|that)\s+(dose|dosage|shot|injection|jab|pill|medicine|medication|meds)\b|(aumenta|sube|baja|reduce|disminuye|s[aá]ltate|salta|dobla|divide|deja|pausa|cambia|ajusta|mueve|retrasa)r?(te)?\s+(tu|la|una|esa)\s+(dosis|inyecci[oó]n|pastilla|medicina|medicamento)/i;

/** GLP-1 medicine names (a question about them is a medical one). */
export const GLP1_NAMES = /\b(ozempic|wegovy|mounjaro|zepbound|rybelsus|semaglutide|tirzepatide|liraglutide|saxenda|glp-?1)\b/i;

/** A question about the dose or its timing: always one for the prescriber. */
export const DOSE_ASK =
  /\b(dos(e|es|age|ing)|titrat\w*|how much (should i |to )?(inject|take)|missed (my |a )?(shot|dose|pill|injection))\b|dosis|titula|cu[aá]nto (me )?(debo |tengo que )?(inyectar|tomar)|se me olvid[oó] (mi |la )?(inyecci[oó]n|dosis|pastilla)|olvid[eé] (mi |la )?(inyecci[oó]n|dosis|pastilla)/i;

const TUMMY_WORDS: readonly [TummyKind, RegExp][] = [
  ['nausea', /\b(nause\w*|queasy|sick to my stomach|feel(ing)? sick)\b/i],
  ['heartburn', /\b(heartburn|reflux|acid|burping|indigestion)\b/i],
  ['constipation', /\b(constipat\w*|backed up|can'?t (go|poop)|bloat\w*)\b/i],
  ['full_fast', /\b(full (so |too )?(fast|quick(ly)?|after a few bites)|get full)\b/i],
  ['low_appetite', /\b(no appetite|not hungry|never hungry|lost my appetite|appetite is (gone|low))\b/i],
  // Stage 53: the same feelings in Spanish.
  ['nausea', spanishStems('n[aá]usea|asco|mareo|mareada|mareado|revuelto el est[oó]mago|me siento mal del est[oó]mago')],
  ['heartburn', spanishStems('acidez|agruras|reflujo|eructo|indigesti[oó]n')],
  ['constipation', spanishStems('estre[ñn]i|no puedo ir al ba[ñn]o|inflamad|hinchad|distensi[oó]n')],
  ['full_fast', spanishStems('me lleno (?:muy |demasiado )?(?:r[aá]pido|pronto)|lleno con (?:pocos|unos) bocados|llena con (?:pocos|unos) bocados')],
  ['low_appetite', spanishStems('sin apetito|no tengo (?:hambre|apetito)|nunca tengo hambre|perd[ií] el apetito|poco apetito')],
];

/** The tummy feeling a message is about, if any (for the built-in coach, with the companion on). */
export function tummyKindIn(text: string): TummyKind | null {
  const t = text.toLowerCase().replace(/[’]/g, "'");
  return TUMMY_WORDS.find(([, re]) => re.test(t))?.[0] ?? null;
}
