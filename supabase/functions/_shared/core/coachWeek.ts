// Sunday notes (Stage 39): the coach's notes on the week. The best day, the
// MVP food, what worked, and one thing to try next week: an experiment that
// adds protein or structure (never less food), counted from the logs as the
// week goes, so the coach can keep score. Pure; built on the phone from
// Home's data, no request.

import type { LoggedMeal } from './coachMoves.ts';
import { addDays, isoWeekday } from './days.ts';
import type { LocalDate } from './types.ts';

export const EXPERIMENTS = ['steady', 'strong_start', 'front_load', 'protein_days', 'train_refuel', 'chef_week'] as const;
export type ExperimentKey = (typeof EXPERIMENTS)[number];

/** How many days (or dishes) each experiment asks for in a week. */
export const EXPERIMENT_TARGET: Record<ExperimentKey, number> = {
  steady: 5,
  strong_start: 3,
  front_load: 3,
  protein_days: 4,
  train_refuel: 2,
  chef_week: 2,
};

/** A strong start: a first meal with at least this much protein. */
export const STRONG_START_G = 25;
/** Before 5pm (app-day minutes). */
const LATE = 1020;
/** Sunday from 5pm, the week is wrapped up (the same as Week Wrapped). */
const SUNDAY_EVENING = 17 * 60;

export interface WeekData {
  /** Logged meals (any range; each week takes its own). */
  meals: readonly LoggedMeal[];
  /** Days with a workout. */
  workoutDates: readonly LocalDate[];
  /** Days a cookbook dish was last cooked in Chef mode, one per dish. */
  cookDates: readonly LocalDate[];
  targetG: number;
}

export interface DayStat {
  date: LocalDate;
  proteinG: number;
  meals: number;
  /** Protein in the day's first meal (null with no meals). */
  firstMealG: number | null;
  /** Protein before 5pm. */
  earlyG: number;
  hit: boolean;
  workout: boolean;
  cooks: number;
}

/** Each day of a week, Monday on, up to and including `through`. */
export function weekStats(weekStart: LocalDate, through: LocalDate, data: WeekData): DayStat[] {
  const days: DayStat[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    if (date > through) break;
    const meals = data.meals.filter((m) => m.date === date).sort((a, b) => a.minutes - b.minutes);
    const proteinG = Math.round(meals.reduce((n, m) => n + m.proteinG, 0));
    days.push({
      date,
      proteinG,
      meals: meals.length,
      firstMealG: meals.length > 0 ? Math.round(meals[0].proteinG) : null,
      earlyG: Math.round(meals.filter((m) => m.minutes < LATE).reduce((n, m) => n + m.proteinG, 0)),
      hit: data.targetG > 0 && meals.length > 0 && proteinG >= data.targetG,
      workout: data.workoutDates.includes(date),
      cooks: data.cookDates.filter((d) => d === date).length,
    });
  }
  return days;
}

/** How far a week got on an experiment. */
export function experimentScore(key: ExperimentKey, days: readonly DayStat[], targetG: number): number {
  switch (key) {
    case 'steady':
      return days.filter((d) => d.meals > 0).length;
    case 'strong_start':
      return days.filter((d) => d.firstMealG !== null && d.firstMealG >= STRONG_START_G).length;
    case 'front_load':
      // Half the day's target in before 5pm.
      return days.filter((d) => targetG > 0 && d.earlyG * 2 >= targetG).length;
    case 'protein_days':
      return days.filter((d) => d.hit).length;
    case 'train_refuel':
      return days.filter((d) => d.workout && d.hit).length;
    case 'chef_week':
      return days.reduce((n, d) => n + d.cooks, 0);
  }
}

export interface Experiment {
  key: ExperimentKey;
  /** The Monday of the week it's for. */
  week: LocalDate;
}

export interface ExperimentProgress extends Experiment {
  done: number;
  target: number;
  hit: boolean;
}

/** An experiment's score for its week, so far. */
export function experimentProgress(experiment: Experiment, today: LocalDate, data: WeekData): ExperimentProgress {
  const through = addDays(experiment.week, 6) < today ? addDays(experiment.week, 6) : today;
  const days = experiment.week > today ? [] : weekStats(experiment.week, through, data);
  const target = EXPERIMENT_TARGET[experiment.key];
  const done = Math.min(experimentScore(experiment.key, days, data.targetG), target);
  return { ...experiment, done, target, hit: done >= target };
}

/** Which week the notes are about, whether they're due (Sunday evening, Monday and Tuesday), and the week to try something new in. */
export function notesWeek(today: LocalDate, appMinutes: number): { weekStart: LocalDate; through: LocalDate; soFar: boolean; due: boolean; nextWeek: LocalDate } {
  const weekday = isoWeekday(today);
  const monday = addDays(today, 1 - weekday);
  if (weekday === 7 && appMinutes >= SUNDAY_EVENING) return { weekStart: monday, through: today, soFar: false, due: true, nextWeek: addDays(monday, 7) };
  if (weekday <= 2) {
    const last = addDays(monday, -7);
    return { weekStart: last, through: addDays(last, 6), soFar: false, due: true, nextWeek: monday };
  }
  return { weekStart: monday, through: today, soFar: true, due: false, nextWeek: monday };
}

/** One thing to try: what the week's numbers say would help most, never the one just tried. */
export function pickExperiment(days: readonly DayStat[], targetG: number, notKey: ExperimentKey | null): ExperimentKey {
  const logged = days.filter((d) => d.meals > 0);
  const total = logged.reduce((n, d) => n + d.proteinG, 0);
  const early = logged.reduce((n, d) => n + d.earlyG, 0);
  const fits: ExperimentKey[] = [];
  if (logged.length < 4) fits.push('steady');
  if (experimentScore('strong_start', days, targetG) < EXPERIMENT_TARGET.strong_start) fits.push('strong_start');
  if (total > 0 && early * 2 < total) fits.push('front_load');
  if (experimentScore('protein_days', days, targetG) < EXPERIMENT_TARGET.protein_days) fits.push('protein_days');
  if (days.some((d) => d.workout) && experimentScore('train_refuel', days, targetG) < EXPERIMENT_TARGET.train_refuel) fits.push('train_refuel');
  fits.push('chef_week', ...EXPERIMENTS);
  return fits.find((k) => k !== notKey) ?? 'chef_week';
}

export interface WeekWin {
  name: string;
  proteinG: number;
  date: LocalDate;
}

export interface SundayNotes {
  weekStart: LocalDate;
  through: LocalDate;
  /** The week is still going (the middle of the week). */
  soFar: boolean;
  loggedDays: number;
  proteinDays: number;
  proteinG: number;
  best: { date: LocalDate; proteinG: number } | null;
  mvp: { name: string; proteinG: number; times: number } | null;
  strongStarts: number;
  /** The share of the week's protein after 5pm (null with none logged). */
  latePct: number | null;
  workoutDays: number;
  /** Dishes cooked in Chef mode. */
  cooks: number;
  /** Dishes from the coach that worked this week, newest first. */
  wins: { name: string; proteinG: number }[];
  /** The experiment that ran this week, and how it went. */
  tried: ExperimentProgress | null;
  /** One thing to try (null when one is already set for that week). */
  next: ExperimentKey | null;
  nextWeek: LocalDate;
}

/** The week the notes are about. */
export interface NotesFrame {
  weekStart: LocalDate;
  through: LocalDate;
  soFar: boolean;
  nextWeek: LocalDate;
}

/** The notes for a week. The one thing to try is left out when one is already set for the week after. */
export function weekNotes(frame: NotesFrame, data: WeekData, experiments: readonly Experiment[], wins: readonly WeekWin[]): SundayNotes {
  const days = weekStats(frame.weekStart, frame.through, data);
  const logged = days.filter((d) => d.meals > 0);
  const best = logged.reduce<DayStat | null>((b, d) => (!b || d.proteinG > b.proteinG ? d : b), null);
  const total = logged.reduce((n, d) => n + d.proteinG, 0);
  const early = logged.reduce((n, d) => n + d.earlyG, 0);
  const foods = new Map<string, { name: string; proteinG: number; times: number }>();
  for (const m of data.meals) {
    if (m.date < frame.weekStart || m.date > frame.through) continue;
    const key = m.name.trim().toLowerCase();
    const f = foods.get(key) ?? { name: m.name.trim(), proteinG: 0, times: 0 };
    foods.set(key, { ...f, proteinG: f.proteinG + m.proteinG, times: f.times + 1 });
  }
  const mvp = [...foods.values()].sort((a, b) => b.proteinG - a.proteinG || b.times - a.times)[0] ?? null;
  const triedOne = experiments.find((e) => e.week === frame.weekStart) ?? null;
  const tried = triedOne ? experimentProgress(triedOne, frame.through, data) : null;
  const set = experiments.some((e) => e.week === frame.nextWeek && e.week !== frame.weekStart);
  const latest = experiments[0]?.key ?? null;
  return {
    weekStart: frame.weekStart,
    through: frame.through,
    soFar: frame.soFar,
    loggedDays: logged.length,
    proteinDays: days.filter((d) => d.hit).length,
    proteinG: total,
    best: best && best.proteinG > 0 ? { date: best.date, proteinG: best.proteinG } : null,
    mvp: mvp && mvp.proteinG > 0 ? { name: mvp.name, proteinG: Math.round(mvp.proteinG), times: mvp.times } : null,
    strongStarts: experimentScore('strong_start', days, data.targetG),
    latePct: total > 0 ? Math.round(((total - early) / total) * 100) : null,
    workoutDays: days.filter((d) => d.workout).length,
    cooks: experimentScore('chef_week', days, data.targetG),
    wins: wins
      .filter((w) => w.date >= frame.weekStart && w.date <= frame.through)
      .slice(0, 2)
      .map(({ name, proteinG }) => ({ name, proteinG })),
    tried,
    next: set || (frame.soFar && triedOne) ? null : pickExperiment(days, data.targetG, triedOne?.key ?? latest),
    nextWeek: frame.nextWeek,
  };
}

/** Sunday notes for today: last week's on Monday and Tuesday, this week's from Sunday evening, the week so far otherwise. */
export function sundayNotes(input: { today: LocalDate; appMinutes: number; data: WeekData; experiments: readonly Experiment[]; wins: readonly WeekWin[] }): SundayNotes {
  const w = notesWeek(input.today, input.appMinutes);
  return weekNotes({ weekStart: w.weekStart, through: w.through, soFar: w.soFar, nextWeek: w.nextWeek }, input.data, input.experiments, input.wins);
}
