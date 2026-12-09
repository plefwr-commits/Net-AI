// Stage 48: the muscle streak. A muscle day is a strength workout and the
// protein target on the same day: the two things that build and keep muscle.
// Two muscle days in a week (Monday to Sunday) lock the week in, and locked
// weeks in a row are the streak. Rest days in between are part of the plan, so
// the streak counts weeks, never days in a row. It matters for everyone, and
// more with every year after 40, or on a GLP-1 medicine.

import { addDays, isoWeekday, weekStart } from './days.ts';
import type { LocalDate } from './types.ts';
import type { WorkoutActivity, WorkoutRecord } from './workouts.ts';

/** The workouts that count as lifting. */
export const MUSCLE_ACTIVITIES: readonly WorkoutActivity[] = ['strength'];
/** Muscle days that lock a week in. */
export const MUSCLE_DAYS_A_WEEK = 2;
/** Locked weeks kept on the phone (about two years). */
export const WEEKS_KEPT = 104;
/** A lift this recently shows the streak card; before that, only an invite for those it matters most to. */
export const LIFTED_LATELY_DAYS = 28;
/** From this age the invite shows even before a first lift. */
export const INVITE_AGE = 40;

export const isLift = (w: Pick<WorkoutRecord, 'activity'>): boolean => MUSCLE_ACTIVITIES.includes(w.activity);

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export interface MuscleDays {
  lifts: ReadonlySet<LocalDate>;
  protein: ReadonlySet<LocalDate>;
  muscle: ReadonlySet<LocalDate>;
}

/** Days with a lift, days the protein target was hit, and the days with both. */
export function muscleDays(input: {
  workouts: Iterable<Pick<WorkoutRecord, 'date' | 'activity'>>;
  days: Iterable<{ date: LocalDate; proteinG: number }>;
  proteinTargetG: number;
}): MuscleDays {
  const lifts = new Set<LocalDate>();
  for (const w of input.workouts) if (isLift(w)) lifts.add(w.date);
  const protein = new Set<LocalDate>();
  if (input.proteinTargetG > 0) for (const d of input.days) if (d.proteinG >= input.proteinTargetG) protein.add(d.date);
  const muscle = new Set([...lifts].filter((d) => protein.has(d)));
  return { lifts, protein, muscle };
}

export interface MuscleWeekDay {
  date: LocalDate;
  /** 1 (Monday) to 7 (Sunday). */
  weekday: number;
  lift: boolean;
  protein: boolean;
  muscle: boolean;
  today: boolean;
  future: boolean;
}

export interface MuscleWeek {
  start: LocalDate;
  days: MuscleWeekDay[];
  count: number;
  locked: boolean;
}

/** This week, Monday to Sunday. */
export function muscleWeek(days: MuscleDays, today: LocalDate): MuscleWeek {
  const start = weekStart(today);
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      weekday: isoWeekday(date),
      lift: days.lifts.has(date),
      protein: days.protein.has(date),
      muscle: days.muscle.has(date),
      today: date === today,
      future: date > today,
    };
  });
  const count = week.filter((d) => d.muscle).length;
  return { start, days: week, count, locked: count >= MUSCLE_DAYS_A_WEEK };
}

/** The weeks (their Mondays, newest first) with two muscle days or more. */
export function lockedWeeksIn(muscle: ReadonlySet<LocalDate>): LocalDate[] {
  const perWeek = new Map<LocalDate, number>();
  for (const d of muscle) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1);
  return cleanWeeks([...perWeek].filter(([, n]) => n >= MUSCLE_DAYS_A_WEEK).map(([w]) => w));
}

/** Mondays only, one each, newest first, about two years of them. */
export function cleanWeeks(raw: unknown): LocalDate[] {
  const dates = (Array.isArray(raw) ? raw : []).filter(isDate).filter((d) => isoWeekday(d) === 1);
  return [...new Set(dates)].sort((a, b) => b.localeCompare(a)).slice(0, WEEKS_KEPT);
}

/** Locked weeks in a row up to now. This week counts once it's locked; until then the streak still stands from last week. */
export function muscleStreak(locked: readonly LocalDate[], today: LocalDate): number {
  const set = new Set(locked);
  let week = weekStart(today);
  if (!set.has(week)) week = addDays(week, -7);
  let n = 0;
  while (set.has(week)) {
    n += 1;
    week = addDays(week, -7);
  }
  return n;
}

/** The longest run of locked weeks ever kept. */
export function bestMuscleStreak(locked: readonly LocalDate[]): number {
  const weeks = cleanWeeks(locked).sort();
  let best = 0;
  let run = 0;
  let prev: LocalDate | null = null;
  for (const w of weeks) {
    run = prev !== null && addDays(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return best;
}

/** The last few weeks, oldest first, and whether each was locked (this week last). */
export function recentWeeks(locked: readonly LocalDate[], today: LocalDate, count = 8): { start: LocalDate; locked: boolean; current: boolean }[] {
  const set = new Set(locked);
  const now = weekStart(today);
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(now, (i - count + 1) * 7);
    return { start, locked: set.has(start), current: start === now };
  });
}

// ---------------------------------------------------------------- Coach

/** What Coach is told about the streak: counts and today's two halves, never dates. */
export interface CoachMuscle {
  weeks: number;
  thisWeek: number;
  liftedToday: boolean;
  muscleToday: boolean;
}

const count = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null);

export function cleanMuscle(raw: unknown): CoachMuscle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const weeks = count(r.weeks, WEEKS_KEPT);
  const thisWeek = count(r.thisWeek, 7);
  if (weeks === null || thisWeek === null) return null;
  const muscleToday = r.muscleToday === true;
  return { weeks, thisWeek, liftedToday: r.liftedToday === true || muscleToday, muscleToday };
}
