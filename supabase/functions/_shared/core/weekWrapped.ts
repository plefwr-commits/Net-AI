// Week Wrapped (Stage 27): a Monday to Sunday week told as a story. How many
// days you showed up, your protein, your best day, your signature dish, how
// you moved and slept, and a title for the week. Built only from things you
// did: never calories, never weight, and eating less never earns anything.

import { addDays, toAppDay } from './days.ts';
import type { DayScore, DayTier } from './dayScore.ts';
import { mealProtein, type MealRecord } from './meals.ts';
import { mealPlants } from './plants.ts';
import type { LocalDate } from './types.ts';

export const PERSONAS = ['protein_machine', 'mover', 'chef', 'flipper', 'early_bird', 'dreamer', 'steady', 'fresh_start'] as const;
export type Persona = (typeof PERSONAS)[number];

/** Grams of protein in a chicken breast, for "that's about 26 chicken breasts". */
export const CHICKEN_BREAST_G = 31;
/** A meal logged before this (app-day minutes) is an early one. */
export const EARLY_MINUTES = 9 * 60;

export interface WeekWrappedInput {
  /** The Monday. */
  weekStart: LocalDate;
  /** The last day counted (the Sunday, or today in a week still going). */
  through: LocalDate;
  /** Each day's score, for the days of the week (missing days count as empty). */
  scores: readonly DayScore[];
  /** Every meal near the week; the ones in it are picked by day. */
  meals: Iterable<MealRecord>;
  timeZone: string;
  /** Check-ins in the week: hours slept. */
  sleep: readonly { date: LocalDate; hours: number }[];
  /** The bottom of the sleep sweet spot. */
  sleepMin: number;
}

export interface WeekWrapped {
  weekStart: LocalDate;
  /** Days of the week that count so far (7 once the Sunday is here). */
  dayCount: number;
  /** Which days had a meal logged, Monday first. */
  logged: boolean[];
  daysLogged: number;
  proteinDays: number;
  totalProteinG: number;
  chickenBreasts: number;
  mealCount: number;
  workoutMinutes: number;
  workoutDays: number;
  /** Different plants this week. */
  plants: number;
  flips: number;
  earlyDays: number;
  ideaMeals: number;
  bestDay: { date: LocalDate; score: number; tier: DayTier } | null;
  /** The average score of the days logged. */
  averageScore: number;
  signatureDish: { name: string; times: number } | null;
  topMeal: { name: string; proteinG: number } | null;
  averageSleep: number | null;
  goodNights: number;
  persona: Persona;
}

/** The week to wrap: from Sunday 5pm it's this week, any other time the week before. */
export function wrappedWeek(today: LocalDate, appMinutes: number, isoWeekdayOfToday: number): { weekStart: LocalDate; through: LocalDate } {
  const monday = addDays(today, -(isoWeekdayOfToday - 1));
  if (isoWeekdayOfToday === 7 && appMinutes >= 17 * 60) return { weekStart: monday, through: today };
  const lastMonday = addDays(monday, -7);
  return { weekStart: lastMonday, through: addDays(lastMonday, 6) };
}

const nameKey = (name: string) => name.trim().toLowerCase();

export function wrapWeek(input: WeekWrappedInput): WeekWrapped {
  const days = Array.from({ length: 7 }, (_, i) => addDays(input.weekStart, i)).filter((d) => d <= input.through);
  const byDate = new Map(input.scores.map((s) => [s.date, s]));
  const scores = days.map((d) => byDate.get(d)).filter((s): s is DayScore => s !== undefined);
  const loggedScores = scores.filter((s) => s.mealCount > 0);
  const inWeek = new Set(days);

  const weekMeals: { meal: MealRecord; date: LocalDate; minutes: number }[] = [];
  for (const meal of input.meals) {
    const at = toAppDay(meal.loggedAt, input.timeZone);
    if (inWeek.has(at.date)) weekMeals.push({ meal, date: at.date, minutes: at.minutes });
  }

  // Signature dish: the meal logged most often (twice or more); ties go to more protein.
  const counts = new Map<string, { name: string; times: number; protein: number }>();
  for (const { meal } of weekMeals) {
    const k = nameKey(meal.foodName);
    const c = counts.get(k) ?? { name: meal.foodName.trim(), times: 0, protein: 0 };
    c.times += 1;
    c.protein = Math.max(c.protein, mealProtein(meal));
    counts.set(k, c);
  }
  const favorite = [...counts.values()].sort((a, b) => b.times - a.times || b.protein - a.protein)[0];
  const top = weekMeals.map((m) => m.meal).sort((a, b) => mealProtein(b) - mealProtein(a))[0];

  const firstMeal = new Map<LocalDate, number>();
  for (const { date, minutes } of weekMeals) firstMeal.set(date, Math.min(firstMeal.get(date) ?? Infinity, minutes));
  const earlyDays = [...firstMeal.values()].filter((m) => m < EARLY_MINUTES).length;

  const best = loggedScores.reduce<DayScore | null>((b, s) => (!b || s.score > b.score ? s : b), null);
  const totalProteinG = Math.round(scores.reduce((n, s) => n + s.proteinG, 0));
  const nights = input.sleep.filter((s) => inWeek.has(s.date));

  const w: Omit<WeekWrapped, 'persona'> = {
    weekStart: input.weekStart,
    dayCount: days.length,
    logged: Array.from({ length: 7 }, (_, i) => (byDate.get(addDays(input.weekStart, i))?.mealCount ?? 0) > 0),
    daysLogged: loggedScores.length,
    proteinDays: scores.filter((s) => s.proteinTargetG > 0 && s.proteinG >= s.proteinTargetG).length,
    totalProteinG,
    chickenBreasts: Math.round(totalProteinG / CHICKEN_BREAST_G),
    mealCount: scores.reduce((n, s) => n + s.mealCount, 0),
    workoutMinutes: scores.reduce((n, s) => n + s.workoutMinutes, 0),
    workoutDays: scores.filter((s) => s.workoutMinutes > 0).length,
    plants: new Set(weekMeals.flatMap(({ meal }) => mealPlants({ plants: meal.plants ?? null, foodName: meal.foodName }))).size,
    flips: scores.reduce((n, s) => n + s.swaps, 0),
    earlyDays,
    ideaMeals: weekMeals.filter((m) => m.meal.source === 'idea').length,
    bestDay: best ? { date: best.date, score: best.score, tier: best.tier } : null,
    averageScore: loggedScores.length ? Math.round(loggedScores.reduce((n, s) => n + s.score, 0) / loggedScores.length) : 0,
    signatureDish: favorite && favorite.times >= 2 ? { name: favorite.name, times: favorite.times } : null,
    topMeal: top ? { name: top.foodName.trim(), proteinG: Math.round(mealProtein(top)) } : null,
    averageSleep: nights.length >= 3 ? Math.round((nights.reduce((n, s) => n + s.hours, 0) / nights.length) * 10) / 10 : null,
    goodNights: nights.filter((s) => s.hours >= input.sleepMin).length,
  };
  return { ...w, persona: personaFor(w) };
}

/**
 * The week's title: whichever thing stood out most, each measured against what
 * a big week of it looks like. A quiet week is a fresh start, never a failure.
 */
export function personaFor(w: Omit<WeekWrapped, 'persona'>): Persona {
  if (w.daysLogged === 0) return 'fresh_start';
  const strength: [Persona, number][] = [
    ['protein_machine', w.proteinDays / 5],
    ['mover', Math.max(w.workoutDays / 4, w.workoutMinutes / 150)],
    ['chef', w.ideaMeals / 4],
    ['flipper', w.flips / 3],
    ['early_bird', w.earlyDays / 5],
    ['dreamer', w.goodNights / 5],
    ['steady', w.daysLogged / 7],
  ];
  // The first in the list wins a tie.
  const [persona, score] = strength.reduce((best, s) => (s[1] > best[1] ? s : best));
  return score >= 0.6 ? persona : 'fresh_start';
}
