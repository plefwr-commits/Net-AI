// Stage 44: Food and feel. Quick feel checks (energy, mood, tummy, 1 to 5)
// next to what was eaten, the patterns they show ("on strong-start days your
// energy averages 0.8 higher"), and 7-day lab experiments that test one
// habit against how the days before felt. Every habit here adds something
// (protein, fiber, plants, a workout, regular meals, sleep); nothing tests or
// rewards eating less, and calories are never part of it. Pure; the phone
// builds the days from Home's data and keeps the checks on the phone.

import { STRONG_START_G } from './coachWeek.ts';
import { addDays } from './days.ts';
import type { LocalDate } from './types.ts';

export const FEEL_DIMS = ['energy', 'mood', 'gut'] as const;
export type FeelDim = (typeof FEEL_DIMS)[number];

/** One check a slot of the day; a second one in the same slot replaces it. */
export const FEEL_SLOTS = ['morning', 'afternoon', 'evening'] as const;
export type FeelSlot = (typeof FEEL_SLOTS)[number];

export const FEEL_MIN = 1;
export const FEEL_MAX = 5;

export interface FeelCheck {
  date: LocalDate;
  slot: FeelSlot;
  energy: number;
  mood: number;
  gut: number;
  /** When it was tapped (ISO). */
  at: string;
}

/** App-day minutes (the day starts at 2am, so 1am is 1500). */
export function feelSlot(appMinutes: number): FeelSlot {
  if (appMinutes < 11 * 60) return 'morning';
  if (appMinutes < 17 * 60) return 'afternoon';
  return 'evening';
}

const score = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= FEEL_MIN && v <= FEEL_MAX ? v : null);

/** A check read back from storage, or null when it isn't one. */
export function cleanFeelCheck(raw: unknown): FeelCheck | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  if (!(FEEL_SLOTS as readonly unknown[]).includes(r.slot)) return null;
  const energy = score(r.energy);
  const mood = score(r.mood);
  const gut = score(r.gut);
  if (energy === null || mood === null || gut === null) return null;
  return { date: r.date, slot: r.slot as FeelSlot, energy, mood, gut, at: typeof r.at === 'string' ? r.at : `${r.date}T12:00:00.000Z` };
}

/** Adds a check, replacing the one in the same slot of the same day. Newest first. */
export function withFeelCheck(checks: readonly FeelCheck[], check: FeelCheck, keepFrom: LocalDate): FeelCheck[] {
  return [check, ...checks.filter((c) => !(c.date === check.date && c.slot === check.slot))]
    .filter((c) => c.date >= keepFrom)
    .sort((a, b) => (a.date === b.date ? b.at.localeCompare(a.at) : b.date.localeCompare(a.date)));
}

const tenth = (n: number) => Math.round(n * 10) / 10;

/** A day's average for each feeling, or null with no check that day. */
export function dayFeel(checks: readonly FeelCheck[], date: LocalDate): Record<FeelDim, number> | null {
  const day = checks.filter((c) => c.date === date);
  if (day.length === 0) return null;
  const avg = (dim: FeelDim) => day.reduce((n, c) => n + c[dim], 0) / day.length;
  return { energy: avg('energy'), mood: avg('mood'), gut: avg('gut') };
}

// ---------- the days

/** What a day had, from the logs (and the morning check-in for sleep). */
export interface FeelDay {
  date: LocalDate;
  meals: number;
  /** Protein in the first meal, or null with no meals. */
  firstMealG: number | null;
  proteinHit: boolean;
  fiberHit: boolean;
  /** Different plants eaten that day. */
  plants: number;
  workout: boolean;
  /** From the good morning check-in; null when there wasn't one. */
  goodSleep: boolean | null;
}

export { STRONG_START_G };
export const PLANTS_A_DAY = 5;
export const STEADY_MEALS = 3;

// ---------- 7-day lab experiments

export const LAB_KEYS = ['strong_start', 'fiber_up', 'five_plants', 'protein_days', 'move_daily', 'steady_meals'] as const;
export type LabKey = (typeof LAB_KEYS)[number];
export const LAB_DAYS = 7;

/** Whether a day did the experiment's habit. */
export function didLab(key: LabKey, day: FeelDay): boolean {
  switch (key) {
    case 'strong_start':
      return day.firstMealG !== null && day.firstMealG >= STRONG_START_G;
    case 'fiber_up':
      return day.fiberHit;
    case 'five_plants':
      return day.plants >= PLANTS_A_DAY;
    case 'protein_days':
      return day.proteinHit;
    case 'move_daily':
      return day.workout;
    case 'steady_meals':
      return day.meals >= STEADY_MEALS;
  }
}

export interface LabRun {
  key: LabKey;
  /** The first of its 7 days. */
  start: LocalDate;
  /** Set once the result has been revealed. */
  seen: boolean;
  /** Kept when revealed, so past experiments still read right once their days are out of reach. */
  outcome?: LabOutcome;
}

export interface LabOutcome {
  verdict: LabVerdict;
  best: FeelDim | null;
  /** The best feeling's change. */
  change: number | null;
}

export function labOutcome(result: LabResult): LabOutcome {
  return { verdict: result.verdict, best: result.best, change: result.best ? result.dims[result.best].change : null };
}

export function cleanLabOutcome(raw: unknown): LabOutcome | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (!(LAB_VERDICTS as readonly unknown[]).includes(r.verdict)) return undefined;
  const best = (FEEL_DIMS as readonly unknown[]).includes(r.best) ? (r.best as FeelDim) : null;
  const change = typeof r.change === 'number' && Number.isFinite(r.change) ? tenth(Math.max(-4, Math.min(4, r.change))) : null;
  return { verdict: r.verdict as LabVerdict, best, change: best ? change : null };
}

export interface LabDayState {
  date: LocalDate;
  /** 1 to 7. */
  n: number;
  /** Null for a day still to come. */
  did: boolean | null;
  /** A feel check that day. */
  felt: boolean;
  today: boolean;
}

export interface LabProgress {
  run: LabRun;
  days: LabDayState[];
  /** Which day it is (1 to 7), or 8 once all 7 are behind it. */
  dayNumber: number;
  doneDays: number;
  feltDays: number;
  finished: boolean;
}

function dayOf(days: readonly FeelDay[], date: LocalDate): FeelDay | undefined {
  return days.find((d) => d.date === date);
}

export function labEnd(run: Pick<LabRun, 'start'>): LocalDate {
  return addDays(run.start, LAB_DAYS - 1);
}

export function labProgress(run: LabRun, today: LocalDate, days: readonly FeelDay[], checks: readonly FeelCheck[]): LabProgress {
  const list: LabDayState[] = [];
  for (let i = 0; i < LAB_DAYS; i++) {
    const date = addDays(run.start, i);
    const day = dayOf(days, date);
    const past = date <= today;
    list.push({
      date,
      n: i + 1,
      did: past ? !!day && didLab(run.key, day) : null,
      felt: checks.some((c) => c.date === date),
      today: date === today,
    });
  }
  const finished = today > labEnd(run);
  const dayNumber = finished ? LAB_DAYS + 1 : Math.max(1, list.findIndex((d) => d.date === today) + 1);
  return {
    run,
    days: list,
    dayNumber,
    doneDays: list.filter((d) => d.did === true).length,
    feltDays: list.filter((d) => d.felt && d.did !== null).length,
    finished,
  };
}

/** Days before an experiment that it's compared with. */
export const LAB_BEFORE_DAYS = 14;
/** Fewest days with a feel check on each side for a fair comparison. */
export const LAB_MIN_DAYS = 2;
/** A change this big (on the 1 to 5 scale) counts as a change. */
export const FEEL_CHANGE = 0.5;

export const LAB_VERDICTS = ['keeper', 'mixed', 'flat', 'thin'] as const;
export type LabVerdict = (typeof LAB_VERDICTS)[number];

export interface LabDimResult {
  before: number | null;
  during: number | null;
  change: number | null;
}

export interface LabResult {
  key: LabKey;
  start: LocalDate;
  doneDays: number;
  /** What the experiment days are compared with. */
  against: 'before' | 'off_days' | null;
  dims: Record<FeelDim, LabDimResult>;
  verdict: LabVerdict;
  /** The feeling that rose most, when one did. */
  best: FeelDim | null;
}

function averages(dates: readonly LocalDate[], checks: readonly FeelCheck[]): { n: number; avg: Record<FeelDim, number> | null } {
  const felt = dates.map((d) => dayFeel(checks, d)).filter((f): f is Record<FeelDim, number> => f !== null);
  if (felt.length === 0) return { n: 0, avg: null };
  const avg = (dim: FeelDim) => felt.reduce((s, f) => s + f[dim], 0) / felt.length;
  return { n: felt.length, avg: { energy: avg('energy'), mood: avg('mood'), gut: avg('gut') } };
}

/**
 * How the experiment's days felt, against the two weeks before it (or, with
 * too few checks before, against its own days that skipped the habit). Only
 * days that did the habit count as experiment days.
 */
export function labResult(run: LabRun, days: readonly FeelDay[], checks: readonly FeelCheck[]): LabResult {
  const runDates = Array.from({ length: LAB_DAYS }, (_, i) => addDays(run.start, i));
  const did = runDates.filter((d) => {
    const day = dayOf(days, d);
    return !!day && didLab(run.key, day);
  });
  const off = runDates.filter((d) => !did.includes(d));
  const beforeDates = Array.from({ length: LAB_BEFORE_DAYS }, (_, i) => addDays(run.start, -1 - i));
  const during = averages(did, checks);
  const before = averages(beforeDates, checks);
  const offDays = averages(off, checks);
  const base = before.n >= LAB_MIN_DAYS ? { against: 'before' as const, ...before } : offDays.n >= LAB_MIN_DAYS ? { against: 'off_days' as const, ...offDays } : null;
  const fair = during.n >= LAB_MIN_DAYS && base !== null;

  const dims = Object.fromEntries(
    FEEL_DIMS.map((dim) => {
      const b = base?.avg ? tenth(base.avg[dim]) : null;
      const d = during.avg ? tenth(during.avg[dim]) : null;
      return [dim, { before: b, during: d, change: fair && b !== null && d !== null ? tenth(d - b) : null }];
    }),
  ) as Record<FeelDim, LabDimResult>;

  let verdict: LabVerdict = 'thin';
  let best: FeelDim | null = null;
  if (fair) {
    const changes = FEEL_DIMS.map((dim) => ({ dim, change: dims[dim].change ?? 0 }));
    const ups = changes.filter((c) => c.change >= FEEL_CHANGE);
    const downs = changes.filter((c) => c.change <= -FEEL_CHANGE);
    verdict = ups.length > 0 && downs.length === 0 ? 'keeper' : ups.length > 0 ? 'mixed' : 'flat';
    best = ups.sort((a, b) => b.change - a.change)[0]?.dim ?? null;
  }
  return { key: run.key, start: run.start, doneDays: did.length, against: fair ? base.against : null, dims, verdict, best };
}

// ---------- patterns

export const PATTERN_KEYS = [...LAB_KEYS, 'good_sleep'] as const;
export type PatternKey = (typeof PATTERN_KEYS)[number];
/** Fewest days with and without a habit (each with a feel check) before a pattern shows. */
export const PATTERN_MIN_DAYS = 3;
/** How far back patterns look. */
export const PATTERN_WINDOW_DAYS = 60;

export interface FeelPattern {
  key: PatternKey;
  dim: FeelDim;
  /** Average on days with the habit, and without it. */
  withAvg: number;
  withoutAvg: number;
  diff: number;
  withDays: number;
  withoutDays: number;
}

function hasHabit(key: PatternKey, day: FeelDay): boolean | null {
  if (key === 'good_sleep') return day.goodSleep;
  return didLab(key, day);
}

/**
 * Habits that went with feeling better, best first, one feeling each. Only
 * positive links show: the point is what helps, never a reason to skip a meal.
 */
export function feelPatterns(days: readonly FeelDay[], checks: readonly FeelCheck[], limit = 3): FeelPattern[] {
  const felt = days.map((day) => ({ day, feel: dayFeel(checks, day.date) })).filter((d): d is { day: FeelDay; feel: Record<FeelDim, number> } => d.feel !== null);
  const found: FeelPattern[] = [];
  for (const key of PATTERN_KEYS) {
    const withIt = felt.filter((d) => hasHabit(key, d.day) === true);
    const without = felt.filter((d) => hasHabit(key, d.day) === false);
    if (withIt.length < PATTERN_MIN_DAYS || without.length < PATTERN_MIN_DAYS) continue;
    let best: FeelPattern | null = null;
    for (const dim of FEEL_DIMS) {
      const a = withIt.reduce((s, d) => s + d.feel[dim], 0) / withIt.length;
      const b = without.reduce((s, d) => s + d.feel[dim], 0) / without.length;
      const diff = tenth(a - b);
      if (diff >= FEEL_CHANGE && (!best || diff > best.diff)) {
        best = { key, dim, withAvg: tenth(a), withoutAvg: tenth(b), diff, withDays: withIt.length, withoutDays: without.length };
      }
    }
    if (best) found.push(best);
  }
  return found.sort((a, b) => b.diff - a.diff || PATTERN_KEYS.indexOf(a.key) - PATTERN_KEYS.indexOf(b.key)).slice(0, limit);
}

/** Days with at least one feel check, in a window ending today. */
export function feltDayCount(checks: readonly FeelCheck[], from: LocalDate, to: LocalDate): number {
  return new Set(checks.filter((c) => c.date >= from && c.date <= to).map((c) => c.date)).size;
}

/**
 * The experiment to suggest: one a pattern hints at (to test it for real),
 * else the habit the last two weeks did least, never the one just run.
 */
export function suggestLab(days: readonly FeelDay[], patterns: readonly FeelPattern[], notKey: LabKey | null, today: LocalDate): LabKey {
  const hinted = patterns.map((p) => p.key).find((k): k is LabKey => k !== 'good_sleep' && k !== notKey);
  if (hinted) return hinted;
  const from = addDays(today, -13);
  const recent = days.filter((d) => d.date >= from && d.date <= today && d.meals > 0);
  const ranked = LAB_KEYS.filter((k) => k !== notKey)
    .map((k, i) => ({ k, i, n: recent.filter((d) => didLab(k, d)).length }))
    .sort((a, b) => a.n - b.n || a.i - b.i);
  return ranked[0]?.k ?? 'strong_start';
}
