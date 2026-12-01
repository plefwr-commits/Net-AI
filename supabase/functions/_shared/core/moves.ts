// Stage 10: Your moves. Power Ups (logged workouts) earn XP, set personal bests
// and build a week streak, all from the per-day workout totals over all history.
// Minutes and counts only: nothing here is about calories, and nothing rewards
// eating less. The streak counts weeks, not days, so rest days never break it.

import { addDays, weekStart } from './days.ts';
import type { LocalDate } from './types.ts';
import type { Intensity, WorkoutActivity, WorkoutDay, WorkoutRecord } from './workouts.ts';

/** XP per Power Up, for up to two a day (Stage 5's XP never counted workouts). */
export const POWER_XP = { perWorkout: 15, maxPerDay: 2 } as const;

export function workoutXp(days: readonly Pick<WorkoutDay, 'count'>[]): number {
  return days.reduce((sum, d) => sum + POWER_XP.perWorkout * Math.min(Math.max(d.count, 0), POWER_XP.maxPerDay), 0);
}

export interface PersonalBests {
  /** The longest single Power Up, in minutes. */
  longest: number;
  /** The most minutes in one day. */
  bestDayMinutes: number;
  /** The most Power Ups in one week (Monday to Sunday). */
  bestWeekCount: number;
  /** The most weeks in a row with a Power Up. */
  bestWeekStreak: number;
}

export interface Moves {
  total: number;
  thisWeek: { count: number; minutes: number };
  lastWeekMinutes: number;
  /** Weeks in a row with a Power Up; this week counts once it has one, and never breaks it while it's still on. */
  weekStreak: number;
  bests: PersonalBests;
  /** The day each best was first reached (null before any Power Up). */
  bestsSetOn: Record<BestKey, LocalDate | null>;
  /** This week, Monday to Sunday: minutes each day. */
  week: { date: LocalDate; minutes: number }[];
}

export function buildMoves(days: readonly WorkoutDay[], today: LocalDate): Moves {
  const live = days.filter((d) => d.count > 0 && d.date <= today);
  const thisMonday = weekStart(today);
  const lastMonday = addDays(thisMonday, -7);
  const byDate = new Map(live.map((d) => [d.date, d]));

  const perWeek = new Map<LocalDate, number>();
  for (const d of live) perWeek.set(weekStart(d.date), (perWeek.get(weekStart(d.date)) ?? 0) + d.count);

  // Week streaks: runs of consecutive Mondays that have a Power Up.
  const mondays = [...perWeek.keys()].sort();
  let bestWeekStreak = 0;
  let run = 0;
  let prev: LocalDate | null = null;
  for (const m of mondays) {
    run = prev !== null && addDays(prev, 7) === m ? run + 1 : 1;
    bestWeekStreak = Math.max(bestWeekStreak, run);
    prev = m;
  }
  let weekStreak = 0;
  let cursor = perWeek.has(thisMonday) ? thisMonday : lastMonday;
  while (perWeek.has(cursor)) {
    weekStreak += 1;
    cursor = addDays(cursor, -7);
  }

  const firstDayWith = (pick: (d: WorkoutDay) => number, best: number): LocalDate | null =>
    best > 0 ? (live.find((d) => pick(d) === best)?.date ?? null) : null;
  const bestWeekCount = Math.max(0, ...perWeek.values());
  const bestWeekMonday = bestWeekCount > 0 ? (mondays.find((m) => perWeek.get(m) === bestWeekCount) ?? null) : null;
  const longest = Math.max(0, ...live.map((d) => d.longest));
  const bestDayMinutes = Math.max(0, ...live.map((d) => d.minutes));

  const minutesBetween = (from: LocalDate, to: LocalDate) => live.filter((d) => d.date >= from && d.date <= to).reduce((n, d) => n + d.minutes, 0);
  return {
    total: live.reduce((n, d) => n + d.count, 0),
    thisWeek: {
      count: perWeek.get(thisMonday) ?? 0,
      minutes: minutesBetween(thisMonday, today),
    },
    lastWeekMinutes: minutesBetween(lastMonday, addDays(thisMonday, -1)),
    weekStreak,
    bests: { longest, bestDayMinutes, bestWeekCount, bestWeekStreak },
    bestsSetOn: {
      longest: firstDayWith((d) => d.longest, longest),
      bestDayMinutes: firstDayWith((d) => d.minutes, bestDayMinutes),
      bestWeekCount: bestWeekMonday,
    },
    week: Array.from({ length: 7 }, (_, i) => {
      const date = addDays(thisMonday, i);
      return { date, minutes: byDate.get(date)?.minutes ?? 0 };
    }),
  };
}

export type BestKey = keyof Omit<PersonalBests, 'bestWeekStreak'>;

/** Which bests a new Power Up beat (only ones that existed before: a first workout sets, it doesn't beat). */
export function bestsBeaten(before: PersonalBests, after: PersonalBests): BestKey[] {
  const keys: BestKey[] = ['longest', 'bestDayMinutes', 'bestWeekCount'];
  return keys.filter((k) => before[k] > 0 && after[k] > before[k]);
}

export interface FavoriteWorkout {
  key: string;
  activity: WorkoutActivity;
  intensity: Intensity;
  minutes: number;
  times: number;
}

/** "Your workouts": what you do most (activity, minutes, effort), from the recent rows, most often first. */
export function favoriteWorkouts(workouts: Iterable<WorkoutRecord>, limit = 4): FavoriteWorkout[] {
  const groups = new Map<string, FavoriteWorkout & { last: string }>();
  for (const w of workouts) {
    const key = `${w.activity}-${w.minutes}-${w.intensity}`;
    const g = groups.get(key) ?? { key, activity: w.activity, intensity: w.intensity, minutes: w.minutes, times: 0, last: '' };
    g.times += 1;
    if (w.loggedAt > g.last) g.last = w.loggedAt;
    groups.set(key, g);
  }
  return [...groups.values()]
    .sort((a, b) => b.times - a.times || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map(({ last: _last, ...f }) => f);
}
