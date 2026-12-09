// Stage 46: the GLP-1 companion's day, from the meals and workouts already on
// the phone and today's water glasses. Home's card and the companion screen
// both read it, so the shield is the same everywhere.

import { useEffect } from 'react';

import { addDays, weekStart } from '@core/days.ts';
import { type DayNote, dayNote, daysSinceShot, nextShotDate, type Shield, shieldFor, STRENGTH_A_WEEK, type TummyLog } from '@core/glp1.ts';
import { waterTargetMl } from '@core/health.ts';
import { mealProtein, mealsOnDay, type MealRecord } from '@core/meals.ts';
import { fiberOn, fiberTargetG } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { gardenMeals } from '@/garden/garden.ts';
import { glassesFor, loadWater, useWater, waterStore } from '@/health/water.ts';
import type { Profile } from '@/profile/profile.ts';

import { type Glp1Data, useGlp1 } from './glp1.ts';

export interface Glp1Now {
  shield: Shield;
  proteinG: number;
  proteinTargetG: number;
  glasses: number;
  waterTarget: number;
  fiberG: number;
  fiberTargetG: number;
  meals: number;
  /** Strength workouts this week (Monday to today). */
  strength: number;
  strengthTarget: number;
  note: DayNote | null;
  /** Days since the weekly shot (0 to 6), or null. */
  daysSince: number | null;
  nextShot: LocalDate | null;
  /** Today's tummy check, or null when not checked yet. */
  tummy: TummyLog | null;
  /** The last seven days, oldest first, and whether the shield went up on each. */
  week: { date: LocalDate; up: boolean; today: boolean }[];
}

export function glp1Now(input: {
  glp1: Glp1Data;
  profile: Pick<Profile, 'weightKg' | 'pregnantOrBreastfeeding' | 'unitPreference'>;
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  timeZone: string;
  today: LocalDate;
  proteinTargetG: number;
  maintainCalories: number;
  glasses: number;
}): Glp1Now {
  const { glp1, profile, today } = input;
  const allMeals = [...input.meals];
  const workouts = [...input.workouts];
  const todays = mealsOnDay(allMeals, today, input.timeZone);
  const proteinG = Math.round(todays.reduce((n, m) => n + mealProtein(m), 0));
  const workoutMinutes = workouts.filter((w) => w.date === today).reduce((n, w) => n + w.minutes, 0);
  const waterTarget = glassesFor(waterTargetMl(profile.weightKg, workoutMinutes), profile.unitPreference === 'imperial');
  const fiberG = Math.round(fiberOn(today, gardenMeals(allMeals, input.timeZone)));
  const fiberTarget = fiberTargetG(input.maintainCalories, profile.pregnantOrBreastfeeding);
  const shield = shieldFor({
    proteinG,
    proteinTargetG: input.proteinTargetG,
    waterGlasses: input.glasses,
    waterTarget,
    fiberG,
    fiberTargetG: fiberTarget,
    meals: todays.length,
  });
  const from = weekStart(today);
  const strength = workouts.filter((w) => w.activity === 'strength' && w.date >= from && w.date <= today).length;
  const weekly = glp1.form === 'weekly' && glp1.shotDay !== null ? glp1.shotDay : null;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, up: date === today ? shield.full || glp1.shieldDays.includes(date) : glp1.shieldDays.includes(date), today: date === today };
  });
  return {
    shield,
    proteinG,
    proteinTargetG: input.proteinTargetG,
    glasses: input.glasses,
    waterTarget,
    fiberG,
    fiberTargetG: fiberTarget,
    meals: todays.length,
    strength,
    strengthTarget: STRENGTH_A_WEEK,
    note: dayNote(glp1.form, glp1.shotDay, today),
    daysSince: weekly === null ? null : daysSinceShot(today, weekly),
    nextShot: weekly === null ? null : nextShotDate(today, weekly),
    tummy: glp1.tummy.find((t) => t.date === today) ?? null,
    week,
  };
}

export type Glp1NowInput = Omit<Parameters<typeof glp1Now>[0], 'glp1' | 'glasses'>;

/** The companion's settings and today's shield, with today's water glasses loaded. */
export function useGlp1Now(input: Glp1NowInput): { glp1: Glp1Data; now: Glp1Now } {
  const glp1 = useGlp1();
  const glasses = useWater(input.today);
  useEffect(() => {
    if (waterStore.get().date !== input.today) void loadWater(input.today);
  }, [input.today]);
  // Off or not set up: nothing shows it, so skip going through the meals.
  const active = glp1.on && glp1.form !== null;
  return { glp1, now: glp1Now({ ...input, ...(active ? {} : { meals: [], workouts: [] }), glp1, glasses }) };
}
