// The good morning check-in (Stage 23): how you slept, for how long, what that
// means for your energy ("charge"), and the kind of day you pick (full, light
// or rest), each with a mission: steps, minutes moving, protein, and a bedtime
// for tonight. Food never changes with the day: a rest day still gets the full
// protein target, and nothing ever says eat less.

import { addDays } from './days.ts';
import type { LocalDate } from './types.ts';

export const SLEEP_QUALITIES = [1, 2, 3, 4, 5] as const;
export type SleepQuality = (typeof SLEEP_QUALITIES)[number];
export const DAY_TYPES = ['full', 'light', 'rest'] as const;
export type DayType = (typeof DAY_TYPES)[number];

export const SLEEP_HOURS = { min: 0, max: 14, step: 0.5 } as const;

/** Recommended sleep by age (CDC / AASM ranges), with the middle as the ideal. */
export function sleepNeed(age: number): { min: number; max: number; ideal: number } {
  if (age < 18) return { min: 8, max: 10, ideal: 9 };
  if (age >= 65) return { min: 7, max: 8, ideal: 7.5 };
  return { min: 7, max: 9, ideal: 8 };
}

/** How the hours compare with the sweet spot. */
export function sleepVerdict(hours: number, need: { min: number; max: number }): 'short' | 'little' | 'sweet' | 'long' {
  if (hours < need.min - 1) return 'short';
  if (hours < need.min) return 'little';
  if (hours <= need.max + 1) return 'sweet';
  return 'long';
}

/**
 * Energy for the day, 0 to 100: hours count for 70 (full marks from the bottom
 * of the sweet spot up; a very long night doesn't add more), how it felt for 30.
 */
export function chargeFor(hours: number, quality: SleepQuality, need: { min: number }): number {
  const hoursPart = Math.min(1, Math.max(0, hours) / need.min) * 70;
  const feelPart = ((quality - 1) / 4) * 30;
  return Math.round(hoursPart + feelPart);
}

export type ChargeTier = 'full' | 'high' | 'half' | 'low';
export function chargeTier(charge: number): ChargeTier {
  return charge >= 85 ? 'full' : charge >= 65 ? 'high' : charge >= 40 ? 'half' : 'low';
}

/**
 * The day to recommend. Full is the usual pick; a low charge says light (or
 * rest when very low), and three or more workout days in a row earn a light one.
 */
export function recommendDay(input: { charge: number; workoutDaysInARow: number }): DayType {
  if (input.charge < 40) return 'rest';
  if (input.charge < 65) return 'light';
  if (input.workoutDaysInARow >= 3) return 'light';
  return 'full';
}

/** Workout days in a row, ending yesterday or today. */
export function workoutDaysInARow(workoutDates: readonly LocalDate[], today: LocalDate): number {
  const set = new Set(workoutDates);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export interface Mission {
  dayType: DayType;
  steps: number;
  moveMinutes: number;
  /** What the minutes are: any workout, an easy one, or stretching. */
  moveKind: 'any' | 'easy' | 'stretch';
  proteinG: number;
  /** Lights out tonight, in minutes after midnight (0 to 1439). */
  bedtimeMinutes: number;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** Full-day steps by age (and gentler when pregnant or breastfeeding). */
export function fullDaySteps(age: number, gentle: boolean): number {
  if (gentle) return 8000;
  if (age < 18) return 12000;
  if (age >= 65) return 7500;
  if (age >= 50) return 9000;
  return 10000;
}

export function missionFor(input: {
  dayType: DayType;
  age: number;
  gentle: boolean;
  proteinTargetG: number;
  /** When they woke (the check-in time is close enough), minutes after midnight. */
  wakeMinutes: number;
  sleepIdeal: number;
}): Mission {
  const full = fullDaySteps(input.age, input.gentle);
  const steps = input.dayType === 'full' ? full : input.dayType === 'light' ? roundTo(full * 0.7, 500) : Math.max(3000, roundTo(full * 0.45, 500));
  const teen = input.age < 18;
  const moveMinutes = input.dayType === 'full' ? (teen ? 60 : input.gentle ? 20 : 30) : input.dayType === 'light' ? 15 : 10;
  const moveKind = input.dayType === 'full' ? (input.gentle ? 'easy' : 'any') : input.dayType === 'light' ? 'easy' : 'stretch';
  // Lights out so the ideal sleep ends at the same wake time tomorrow, to the quarter hour.
  const bed = (((input.wakeMinutes - input.sleepIdeal * 60) % 1440) + 1440) % 1440;
  return { dayType: input.dayType, steps, moveMinutes, moveKind, proteinG: Math.round(input.proteinTargetG), bedtimeMinutes: roundTo(bed, 15) % 1440 };
}

export interface MissionItem {
  key: 'steps' | 'move' | 'protein';
  done: boolean;
  /** 0 to 1. */
  progress: number;
}

export function missionProgress(input: {
  mission: Mission;
  stepsDone: boolean;
  moveMinutesToday: number;
  proteinToday: number;
  /** Stage 26: today's steps from Apple Health or Health Connect, when connected. */
  stepsToday?: number | null;
}): MissionItem[] {
  // Counted steps fill the bar and finish it at the target; tapping done still works.
  const counted = input.stepsToday != null ? Math.min(1, Math.max(0, input.stepsToday) / Math.max(1, input.mission.steps)) : 0;
  const stepsDone = input.stepsDone || counted >= 1;
  const move = Math.min(1, input.moveMinutesToday / Math.max(1, input.mission.moveMinutes));
  const protein = Math.min(1, input.proteinToday / Math.max(1, input.mission.proteinG));
  return [
    { key: 'steps', done: stepsDone, progress: stepsDone ? 1 : counted },
    { key: 'move', done: move >= 1, progress: move },
    { key: 'protein', done: protein >= 1, progress: protein },
  ];
}

export interface SleepEntry {
  date: LocalDate;
  hours: number;
  quality: SleepQuality;
}

/** Nights in a row (ending today) with sleep in or above the sweet spot. */
export function goodSleepStreak(entries: readonly SleepEntry[], today: LocalDate, need: { min: number }): number {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  let n = 0;
  let day = today;
  for (;;) {
    const e = byDate.get(day);
    if (!e || e.hours < need.min) return n;
    n += 1;
    day = addDays(day, -1);
  }
}

/** Average hours over the last seven check-ins (null with fewer than three). */
export function averageSleep(entries: readonly SleepEntry[], today: LocalDate): number | null {
  const from = addDays(today, -6);
  const week = entries.filter((e) => e.date >= from && e.date <= today);
  if (week.length < 3) return null;
  return Math.round((week.reduce((n, e) => n + e.hours, 0) / week.length) * 10) / 10;
}

/** Stage 24: days in a row with a check-in, ending today. */
export function checkinStreak(dates: readonly LocalDate[], today: LocalDate): number {
  const set = new Set(dates);
  let n = 0;
  let day = today;
  while (set.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}
