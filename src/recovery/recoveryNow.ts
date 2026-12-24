// Stage 48: today's recovery day, its recharge, and the muscle streak, from the
// meals and workouts already on the phone, the morning check-in (or last night
// from Apple Health or Health Connect), and today's water glasses. Home's cards,
// Progress and Coach all read it, so they always agree.

import { useEffect } from 'react';

import { sleepNeed } from '@core/dayCheckin.ts';
import { addDays } from '@core/days.ts';
import { ageOn } from '@core/eligibility.ts';
import { waterTargetMl } from '@core/health.ts';
import { usableNight } from '@core/healthSync.ts';
import { mealProtein, mealsOnDay, type MealRecord } from '@core/meals.ts';
import {
  bestMuscleStreak,
  type CoachMuscle,
  cleanWeeks,
  INVITE_AGE,
  isLift,
  LIFTED_LATELY_DAYS,
  lockedWeeksIn,
  muscleDays,
  muscleStreak,
  muscleWeek,
  type MuscleWeek,
  recentWeeks,
} from '@core/muscle.ts';
import { mealFiber } from '@core/plants.ts';
import { type CoachRecovery, type Recharge, rechargeFor, type RecoveryDay, recoveryDay } from '@core/recovery.ts';
import type { DayTotals, LocalDate } from '@core/types.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import type { DayCheckin } from '@/checkin/dayCheckin.ts';
import { gardenMeals } from '@/garden/garden.ts';
import { glassesFor, loadWater, useWater, waterStore } from '@/health/water.ts';
import type { Profile } from '@/profile/profile.ts';

import { keepLockedWeeks, useRecovery } from './recovery.ts';

export interface MuscleNow {
  /** The streak card once they've lifted lately (or have a streak); otherwise an invite for those it matters most to. */
  mode: 'streak' | 'invite';
  week: MuscleWeek;
  streak: number;
  best: number;
  liftedToday: boolean;
  proteinToday: boolean;
  muscleToday: boolean;
  /** Protein still to go today for a muscle day (0 once hit). */
  proteinToGoG: number;
  /** The last eight weeks, oldest first. */
  recent: { start: LocalDate; locked: boolean; current: boolean }[];
}

export interface RecoveryNow {
  recovery: RecoveryDay | null;
  recharge: Recharge;
  glasses: number;
  waterTarget: number;
  /** Null: no muscle card for them. */
  muscle: MuscleNow | null;
  /** Locked weeks the phone's data shows (kept so the streak outlasts it). */
  lockedNow: LocalDate[];
}

/** Last night: the check-in's answer, or what Apple Health or Health Connect saw. */
export function lastSleep(checkin: DayCheckin | null, healthSleep: { date: LocalDate; minutes: number } | null, today: LocalDate): { hours: number; quality: DayCheckin['quality'] | null } | null {
  if (checkin) return { hours: checkin.hours, quality: checkin.quality };
  return healthSleep && healthSleep.date === today && usableNight(healthSleep.minutes) ? { hours: healthSleep.minutes / 60, quality: null } : null;
}

export function recoveryNow(input: {
  profile: Pick<Profile, 'birthDate' | 'weightKg' | 'unitPreference'>;
  meals: Iterable<MealRecord>;
  workouts: Iterable<WorkoutRecord>;
  /** The merged day totals (reward protein counts, so editing a portion up never makes a muscle day). */
  days: readonly Pick<DayTotals, 'date' | 'rewardProteinG'>[];
  timeZone: string;
  today: LocalDate;
  proteinTargetG: number;
  checkin: DayCheckin | null;
  /** Last night from Apple Health or Health Connect, used when there's no check-in. */
  healthSleep: { date: LocalDate; minutes: number } | null;
  glasses: number;
  /** Weeks kept on the phone from before. */
  keptWeeks: readonly LocalDate[];
  glp1On: boolean;
}): RecoveryNow {
  const { today, profile } = input;
  const allMeals = [...input.meals];
  const workouts = [...input.workouts];
  const age = ageOn(profile.birthDate, today);

  // ---- recovery
  const sleep = lastSleep(input.checkin, input.healthSleep, today);
  const recovery = recoveryDay({ today, sleep, sleepNeed: sleepNeed(age), workouts });
  const todays = mealsOnDay(allMeals, today, input.timeZone);
  const fiberById = new Map(gardenMeals(todays, input.timeZone).map((m) => [m.id, mealFiber(m)]));
  const workoutMinutes = workouts.filter((w) => w.date === today).reduce((n, w) => n + w.minutes, 0);
  const waterTarget = glassesFor(waterTargetMl(profile.weightKg, workoutMinutes), profile.unitPreference === 'imperial');
  const recharge = rechargeFor({
    meals: todays.map((m) => ({ proteinG: mealProtein(m), fiberG: fiberById.get(m.id) ?? 0 })),
    glasses: input.glasses,
    waterTarget,
  });

  const { muscle, lockedNow } = muscleNow({ ...input, workouts, age });

  return { recovery, recharge, glasses: input.glasses, waterTarget, muscle, lockedNow };
}

/** The muscle streak (Home, Progress and Coach), or null when there's no card for them, and the locked weeks to keep. */
export function muscleNow(input: {
  workouts: readonly WorkoutRecord[];
  /** The merged day totals (reward protein counts, so editing a portion up never makes a muscle day). */
  days: readonly Pick<DayTotals, 'date' | 'rewardProteinG'>[];
  today: LocalDate;
  age: number;
  proteinTargetG: number;
  keptWeeks: readonly LocalDate[];
  glp1On: boolean;
}): { muscle: MuscleNow | null; lockedNow: LocalDate[] } {
  const { today, workouts } = input;
  const protein = input.days.map((d) => ({ date: d.date, proteinG: d.rewardProteinG }));
  const days = muscleDays({ workouts, days: protein, proteinTargetG: input.proteinTargetG });
  const lockedNow = lockedWeeksIn(days.muscle);
  const locked = cleanWeeks([...lockedNow, ...input.keptWeeks]);
  const streak = muscleStreak(locked, today);
  const liftedLately = workouts.some((w) => isLift(w) && w.date >= addDays(today, -(LIFTED_LATELY_DAYS - 1)) && w.date <= today);
  const mode = liftedLately || streak > 0 ? 'streak' : input.age >= INVITE_AGE || input.glp1On ? 'invite' : null;
  if (!mode) return { muscle: null, lockedNow };
  const proteinG = protein.find((d) => d.date === today)?.proteinG ?? 0;
  const muscle: MuscleNow = {
    mode,
    week: muscleWeek(days, today),
    streak,
    best: Math.max(bestMuscleStreak(locked), streak),
    liftedToday: days.lifts.has(today),
    proteinToday: days.protein.has(today),
    muscleToday: days.muscle.has(today),
    proteinToGoG: Math.max(Math.ceil(input.proteinTargetG - proteinG), 0),
    recent: recentWeeks(locked, today),
  };
  return { muscle, lockedNow };
}

/** Home's recovery day and muscle streak, with today's water and the weeks kept on the phone. */
export function useRecoveryNow(
  input: Omit<Parameters<typeof recoveryNow>[0], 'profile' | 'glasses' | 'keptWeeks'> & { profile: Parameters<typeof recoveryNow>[0]['profile'] | null },
): RecoveryNow | null {
  const glasses = useWater(input.today);
  useEffect(() => {
    if (waterStore.get().date !== input.today) void loadWater(input.today);
  }, [input.today]);
  const kept = useRecovery();
  const { profile } = input;
  const now = profile && input.proteinTargetG > 0 ? recoveryNow({ ...input, profile, glasses, keptWeeks: kept.lockedWeeks }) : null;
  useKeepLockedWeeks(now?.lockedNow, kept.loaded);
  return now;
}

/** Keeps the weeks the phone's data shows as locked, so the streak outlasts them. */
export function useKeepLockedWeeks(weeks: readonly LocalDate[] | undefined, loaded: boolean): void {
  const key = (weeks ?? []).join(',');
  useEffect(() => {
    if (loaded && key) keepLockedWeeks(key.split(','));
  }, [key, loaded]);
}

/** What Coach is told: why today is a recovery day, never the hours or the workout. */
export function coachRecovery(now: RecoveryNow): CoachRecovery | null {
  return now.recovery ? { reasons: now.recovery.reasons } : null;
}

/** What Coach is told about the streak (only once there's a streak card). */
export function coachMuscle(now: RecoveryNow): CoachMuscle | null {
  const m = now.muscle;
  if (!m || m.mode !== 'streak') return null;
  return { weeks: m.streak, thisWeek: m.week.count, liftedToday: m.liftedToday, muscleToday: m.muscleToday };
}
