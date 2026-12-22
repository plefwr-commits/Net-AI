// Stage 44: Food and feel on the phone. Feel checks (energy, mood, tummy) and
// lab experiments are kept on this phone for each user, like the morning
// check-in, and never uploaded. The days they're read against come from
// Home's data: meals, workouts, fiber and plants (Stage 43) and sleep from
// the good morning check-in (Stage 23).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import type { CoachFeel } from '@core/coachChat.ts';
import { addDays, toAppDay } from '@core/days.ts';
import {
  cleanFeelCheck,
  cleanLabOutcome,
  type FeelCheck,
  type FeelDay,
  type FeelPattern,
  feelPatterns,
  type FeelSlot,
  feltDayCount,
  LAB_DAYS,
  LAB_KEYS,
  type LabKey,
  type LabProgress,
  labEnd,
  labOutcome,
  labProgress,
  labResult,
  type LabRun,
  PATTERN_WINDOW_DAYS,
  suggestLab,
  withFeelCheck,
} from '@core/feel.ts';
import { mealProtein, type MealRecord } from '@core/meals.ts';
import { mealFiber, mealPlants } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import type { DayCheckin } from '@/checkin/dayCheckin.ts';
import { gardenMeals } from '@/garden/garden.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/feel/v1';
/** Checks older than this are dropped (patterns look back 60 days). */
export const FEEL_KEEP_DAYS = 90;
const RUNS_KEPT = 12;
const key = (userId: string) => `${KEY}/${userId}`;

export interface FeelState {
  userId: string | null;
  /** Newest first. */
  checks: FeelCheck[];
  /** Lab experiments, newest first; the first is the current or last one. */
  runs: LabRun[];
}

export const feelStore = createStore<FeelState>({ userId: null, checks: [], runs: [] });

/** A check just saved on this phone: the card pops once for it. */
export const feelSavedStore = createStore<{ date: LocalDate; slot: FeelSlot; at: number } | null>(null);

function parseRuns(v: unknown): LabRun[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((x): LabRun[] => {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
    if (!(LAB_KEYS as readonly unknown[]).includes(r.key) || typeof r.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.start)) return [];
    const outcome = cleanLabOutcome(r.outcome);
    return [{ key: r.key as LabKey, start: r.start, seen: r.seen === true, ...(outcome ? { outcome } : {}) }];
  });
}

function parse(raw: string | null): Omit<FeelState, 'userId'> {
  if (!raw) return { checks: [], runs: [] };
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const checks = (Array.isArray(v.checks) ? v.checks : []).map(cleanFeelCheck).filter((c): c is FeelCheck => c !== null);
    return { checks, runs: parseRuns(v.runs).slice(0, RUNS_KEPT) };
  } catch {
    return { checks: [], runs: [] };
  }
}

let loading: Promise<void> | null = null;

export function loadFeel(): Promise<void> {
  const userId = currentUserId();
  if (!userId || feelStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    feelStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: Omit<FeelState, 'userId'>): void {
  const userId = currentUserId();
  feelStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

export function useFeel(): Omit<FeelState, 'userId'> {
  const state = useStore(feelStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadFeel();
  }, [userId]);
  return state.userId === userId ? state : { checks: [], runs: [] };
}

export async function saveFeelCheck(date: LocalDate, slot: FeelSlot, energy: number, mood: number, gut: number): Promise<void> {
  await loadFeel();
  const { checks, runs } = feelStore.get();
  const check: FeelCheck = { date, slot, energy, mood, gut, at: new Date().toISOString() };
  save({ checks: withFeelCheck(checks, check, addDays(date, -FEEL_KEEP_DAYS)), runs });
  feelSavedStore.set({ date, slot, at: Date.now() });
  track('feel_checked', { slot });
}

/** Starts a 7-day experiment today, replacing one still running. */
export async function startLab(labKey: LabKey, today: LocalDate): Promise<void> {
  await loadFeel();
  const { checks, runs } = feelStore.get();
  const kept = runs.filter((r) => today > labEnd(r) || r.start > today).filter((r) => r.start !== today);
  save({ checks, runs: [{ key: labKey, start: today, seen: false }, ...kept].slice(0, RUNS_KEPT) });
  track('lab_started', { key: labKey });
}

/** Stops the experiment that's running (it's forgotten, not scored). */
export async function stopLab(today: LocalDate): Promise<void> {
  await loadFeel();
  const { checks, runs } = feelStore.get();
  save({ checks, runs: runs.filter((r) => !(r.start <= today && today <= labEnd(r))) });
}

/** The result was revealed: it moves to past results. */
export async function seeLab(start: LocalDate, days: readonly FeelDay[]): Promise<void> {
  await loadFeel();
  const { checks, runs } = feelStore.get();
  const run = runs.find((r) => r.start === start);
  if (!run || run.seen) return;
  const outcome = labOutcome(labResult(run, days, checks));
  save({ checks, runs: runs.map((r) => (r.start === start ? { ...r, seen: true, outcome } : r)) });
  track('lab_result', { key: run.key, verdict: outcome.verdict });
}

export async function clearFeel(userId: string | null, options: { erase: boolean }): Promise<void> {
  feelStore.set({ userId: null, checks: [], runs: [] });
  feelSavedStore.set(null);
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}

/** The experiment running today (or waiting to be revealed), if any. */
export function currentRun(runs: readonly LabRun[], today: LocalDate): LabRun | null {
  return runs.find((r) => r.start <= today && (today <= labEnd(r) || !r.seen)) ?? null;
}

/** Each app day from `from` to `to`, with what it had. */
export function feelDays(input: {
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  checkins: Record<LocalDate, DayCheckin>;
  timeZone: string;
  from: LocalDate;
  to: LocalDate;
  proteinTargetG: number;
  fiberTargetG: number;
  /** Women part 1: how each night felt (1 to 5), for days without a good morning check-in. */
  nights?: Record<LocalDate, number>;
}): FeelDay[] {
  const meals = [...input.meals]
    .map((m) => ({ m, at: toAppDay(m.loggedAt, input.timeZone) }))
    .filter((x) => x.at.date >= input.from && x.at.date <= input.to)
    .sort((a, b) => a.at.minutes - b.at.minutes);
  const garden = new Map(gardenMeals(meals.map((x) => x.m), input.timeZone).map((g) => [g.id, g]));
  const workoutDays = new Set([...input.workouts].map((w) => w.date));
  const days: FeelDay[] = [];
  for (let date = input.from; date <= input.to; date = addDays(date, 1)) {
    const today = meals.filter((x) => x.at.date === date).map((x) => x.m);
    const protein = today.reduce((n, m) => n + mealProtein(m), 0);
    const fiber = today.reduce((n, m) => {
      const g = garden.get(m.id);
      return n + (g ? mealFiber(g) : 0);
    }, 0);
    const plants = new Set(today.flatMap((m) => {
      const g = garden.get(m.id);
      return g ? mealPlants(g) : [];
    }));
    const night = input.checkins[date]?.quality ?? input.nights?.[date] ?? null;
    days.push({
      date,
      meals: today.length,
      firstMealG: today.length > 0 ? Math.round(mealProtein(today[0])) : null,
      proteinHit: today.length > 0 && input.proteinTargetG > 0 && protein >= input.proteinTargetG,
      fiberHit: today.length > 0 && fiber >= input.fiberTargetG,
      plants: plants.size,
      workout: workoutDays.has(date),
      goodSleep: night === null ? null : night >= 4,
    });
  }
  return days;
}

/** Days with feel checks a first pattern needs (3 with a habit, 3 without). */
export const PATTERN_NEED_DAYS = 6;

export interface FeelNow {
  days: FeelDay[];
  /** The experiment running, or finished and waiting to be revealed. */
  lab: LabProgress | null;
  patterns: FeelPattern[];
  /** Days with a feel check in the pattern window. */
  feltDays: number;
  /** What to suggest when no experiment is running. */
  suggest: LabKey;
  /** Revealed experiments, newest first. */
  past: LabRun[];
}

export function feelNow(input: {
  checks: readonly FeelCheck[];
  runs: readonly LabRun[];
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  checkins: Record<LocalDate, DayCheckin>;
  timeZone: string;
  today: LocalDate;
  proteinTargetG: number;
  fiberTargetG: number;
  nights?: Record<LocalDate, number>;
}): FeelNow {
  const from = addDays(input.today, -(PATTERN_WINDOW_DAYS - 1));
  const days = feelDays({ ...input, from, to: input.today });
  const run = currentRun(input.runs, input.today);
  const lab = run ? labProgress(run, input.today, days, input.checks) : null;
  const patterns = feelPatterns(days, input.checks);
  const past = input.runs.filter((r) => r.seen);
  return {
    days,
    lab,
    patterns,
    feltDays: feltDayCount(input.checks, from, input.today),
    suggest: suggestLab(days, patterns, past[0]?.key ?? null, input.today),
    past,
  };
}


/** What Ask Coach may know: the experiment running now and the clearest pattern (never the checks). */
export function coachFeel(now: FeelNow | null): CoachFeel | null {
  if (!now) return null;
  const lab = now.lab && !now.lab.finished ? { key: now.lab.run.key, day: Math.min(now.lab.dayNumber, LAB_DAYS) } : null;
  const top = now.patterns[0];
  const pattern = top ? { key: top.key, dim: top.dim } : null;
  return lab || pattern ? { lab, pattern } : null;
}
