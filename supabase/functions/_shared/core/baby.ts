// Better help 3: where she is in a pregnancy or with a new baby, and what that
// asks of food. The weeks are counted the usual way (40 of them, from 280 days
// before the due date). The extra food for each stage is what MedlinePlus and
// the NIDDK give for pregnancy, and what health.gov gives for breastfeeding.
//
// Nothing here talks about her weight or the size of the baby, and a due date
// that has passed never means the baby came: she says so herself. Pure; the
// phone keeps the dates and the signs, and sends none of them anywhere.

import { addDays, daysBetween } from './days.ts';
import type { Need } from './feelGood.ts';
import type { LocalDate } from './types.ts';

/** `due` is null while she doesn't have a date yet. `ended` keeps only that the page was put away. */
export type BabyPlan = { kind: 'expecting'; due: LocalDate | null } | { kind: 'born'; on: LocalDate; feeding: boolean } | { kind: 'ended' };

export type BabyStage = 'first' | 'second' | 'third' | 'newborn' | 'later';

export const PREGNANCY_DAYS = 280;
/** The second trimester starts at 14 weeks, the third at 28. */
const SECOND_FROM = 14 * 7;
const THIRD_FROM = 28 * 7;
/** The first twelve weeks after a birth. */
const NEWBORN_DAYS = 12 * 7;
/** The page follows her for the baby's first year, and for as long as she breastfeeds. */
const YEAR_DAYS = 365;
/** This long after the due date the weeks stop counting, and the page just asks how things are. */
export const PAST_DUE_DAYS = 21;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

/** A plan read back from storage, or null when it isn't one. */
export function cleanBabyPlan(raw: unknown): BabyPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === 'ended') return { kind: 'ended' };
  if (r.kind === 'expecting' && (r.due === null || isDate(r.due))) return { kind: 'expecting', due: r.due };
  if (r.kind === 'born' && isDate(r.on)) return { kind: 'born', on: r.on, feeding: r.feeding === true };
  return null;
}

/** A due date the wheels can hold: from three weeks ago to a full pregnancy from now. */
export function dueDateOk(due: LocalDate, today: LocalDate): boolean {
  const days = daysBetween(today, due);
  return days >= -PAST_DUE_DAYS && days <= PREGNANCY_DAYS;
}

/** A birth date the wheels can hold: today or earlier, up to two years back. */
export function birthDateOk(on: LocalDate, today: LocalDate): boolean {
  const days = daysBetween(on, today);
  return days >= 0 && days <= YEAR_DAYS * 2;
}

/** The year that makes a month and day a due date: the closest one that fits, or null. */
export function dueDateFor(month: number, day: number, today: LocalDate): LocalDate | null {
  return near(month, day, today, [0, 1, -1], (d) => dueDateOk(d, today));
}

/** The latest such day that isn't after today. */
export function birthDateFor(month: number, day: number, today: LocalDate): LocalDate | null {
  return near(month, day, today, [0, -1], (d) => birthDateOk(d, today));
}

function near(month: number, day: number, today: LocalDate, years: readonly number[], ok: (d: LocalDate) => boolean): LocalDate | null {
  const year = Number(today.slice(0, 4));
  const two = (n: number) => String(n).padStart(2, '0');
  for (const by of years) {
    const last = new Date(Date.UTC(year + by, month, 0)).getUTCDate();
    if (day > last) continue;
    const date = `${year + by}-${two(month)}-${two(day)}`;
    if (ok(date)) return date;
  }
  return null;
}

export type BabyNow =
  | {
      kind: 'expecting';
      due: LocalDate | null;
      /** Full weeks so far, or null without a date (or long past it). */
      week: number | null;
      stage: BabyStage | null;
      /** The due date is here or has passed. */
      dueNow: boolean;
      /** Weeks past it: nothing is counted or assumed anymore. */
      longPast: boolean;
    }
  | { kind: 'born'; on: LocalDate; feeding: boolean; days: number; stage: BabyStage; /** Still in the first year, or still breastfeeding. */ active: boolean }
  | { kind: 'ended' };

export function babyNow(plan: BabyPlan | null, today: LocalDate): BabyNow | null {
  if (!plan) return null;
  if (plan.kind === 'ended') return { kind: 'ended' };
  if (plan.kind === 'born') {
    const days = Math.max(0, daysBetween(plan.on, today));
    return { kind: 'born', on: plan.on, feeding: plan.feeding, days, stage: days < NEWBORN_DAYS ? 'newborn' : 'later', active: days <= YEAR_DAYS || plan.feeding };
  }
  if (plan.due === null) return { kind: 'expecting', due: null, week: null, stage: null, dueNow: false, longPast: false };
  const toGo = daysBetween(today, plan.due);
  const longPast = toGo < -PAST_DUE_DAYS;
  const days = Math.max(0, PREGNANCY_DAYS - toGo);
  return {
    kind: 'expecting',
    due: plan.due,
    week: longPast ? null : Math.floor(days / 7),
    stage: days < SECOND_FROM ? 'first' : days < THIRD_FROM ? 'second' : 'third',
    dueNow: toGo <= 0,
    longPast,
  };
}

/** Extra calories a day, on top of her usual: a stage of pregnancy, or breastfeeding. */
export const STAGE_KCAL = { first: 0, second: 340, third: 450, feeding: 340 } as const;

export function stageKcal(now: BabyNow | null): number {
  if (now?.kind === 'born') return now.feeding ? STAGE_KCAL.feeding : 0;
  if (now?.kind !== 'expecting' || !now.stage || now.longPast) return 0;
  return now.stage === 'second' || now.stage === 'third' ? STAGE_KCAL[now.stage] : 0;
}

/**
 * Whether food keeps to what's safe while pregnant. Null when she hasn't said
 * where she is, so the plan's own answer stands.
 */
export function pregnancyRules(plan: BabyPlan | null): boolean | null {
  return plan ? plan.kind === 'expecting' : null;
}

/** Iron a day at 19 and over (NIH): 27 mg while pregnant, 9 mg while breastfeeding, 18 mg otherwise. */
export function stageIronMg(now: BabyNow | null): number | null {
  if (now?.kind === 'expecting') return 27;
  return now?.kind === 'born' ? (now.feeding ? 9 : 18) : null;
}

/** The needs the baby page picks its dishes by, at each stage. */
export function stageNeeds(now: BabyNow | null): readonly Need[] {
  if (now?.kind === 'born') return now.stage === 'newborn' ? ['oneHand', 'sleep'] : ['energy', 'sleep'];
  if (now?.kind !== 'expecting' || !now.stage) return ['sleep', 'energy'];
  return now.stage === 'first' ? ['queasy', 'sleep'] : now.stage === 'second' ? ['energy', 'backedUp'] : ['heartburn', 'energy'];
}

// ---------- how her body feels today

export const PREGNANT_SIGNS = ['queasy', 'heartburn', 'backedUp', 'headache', 'swelling'] as const;
export const NEWBORN_SIGNS = ['sore', 'hungry', 'oneHand', 'backedUp'] as const;
export const BABY_SIGNS = ['queasy', 'heartburn', 'backedUp', 'headache', 'swelling', 'sore', 'hungry', 'oneHand'] as const;
export type BabySign = (typeof BABY_SIGNS)[number];

/** The signs that can mean she needs a call today (CDC, Hear Her). */
export const CALL_SIGNS: readonly BabySign[] = ['headache', 'swelling'];

export interface BabyDay {
  date: LocalDate;
  signs: BabySign[];
}

export const BABY_KEEP_DAYS = 120;

/** What the check-in asks about at this stage; nothing once the first year is over. */
export function babySigns(now: BabyNow | null): readonly BabySign[] {
  if (now?.kind === 'expecting') return PREGNANT_SIGNS;
  return now?.kind === 'born' && now.active ? NEWBORN_SIGNS : [];
}

export function cleanBabyDay(raw: unknown): BabyDay | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isDate(r.date) || !Array.isArray(r.signs)) return null;
  const signs = r.signs;
  return { date: r.date, signs: BABY_SIGNS.filter((s) => signs.includes(s)) };
}

/** Puts a day's signs in, replacing that day's earlier ones. Newest first. */
export function withBabyDay(days: readonly BabyDay[], day: BabyDay): BabyDay[] {
  const from = addDays(day.date, -BABY_KEEP_DAYS);
  return [day, ...days.filter((d) => d.date !== day.date && d.date >= from)].sort((a, b) => b.date.localeCompare(a.date));
}

const SIGN_NEED: Record<BabySign, Need> = {
  queasy: 'queasy',
  heartburn: 'heartburn',
  backedUp: 'backedUp',
  headache: 'sore',
  swelling: 'sore',
  sore: 'sore',
  hungry: 'hungry',
  oneHand: 'oneHand',
};

/** What today's signs ask of food. */
export function babyNeeds(signs: readonly BabySign[]): Need[] {
  return [...new Set(signs.map((s) => SIGN_NEED[s]))];
}
