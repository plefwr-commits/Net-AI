// Week Wrapped on the phone (Stage 27): the week to wrap, its numbers (from
// the same data as Home: each day scored, the meals, the check-ins), and which
// weeks this person has already watched (kept on this phone for each user, so
// Home's card shows once).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { sleepNeed } from '@core/dayCheckin.ts';
import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import { ageOn } from '@core/eligibility.ts';
import type { HomeState } from '@core/homeState.ts';
import type { MergedHome } from '@core/homeSnapshot.ts';
import type { LocalDate } from '@core/types.ts';
import { type WeekWrapped, wrappedWeek, wrapWeek } from '@core/weekWrapped.ts';

import { currentUserId } from '@/auth/session.ts';
import type { DayCheckin } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import type { Profile } from '@/profile/profile.ts';
import { scoreOn } from '@/recap/dayRecap.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/wrapped-seen/v1';
const KEEP = 12;
const key = (userId: string) => `${KEY}/${userId}`;

/** The Home card shows from Sunday 5pm through Tuesday. */
export function wrappedCardDue(appMinutes: number, weekday: number): boolean {
  return (weekday === 7 && appMinutes >= 17 * 60) || weekday === 1 || weekday === 2;
}

export function wrappedFor(input: {
  profile: Profile;
  merged: MergedHome;
  state: HomeState;
  timeZone: string;
  nowMs: number;
  checkins: Record<LocalDate, DayCheckin>;
  /** A Monday, to wrap that week instead. */
  weekStart?: LocalDate;
}): WeekWrapped {
  const app = toAppDay(input.nowMs, input.timeZone);
  const auto = wrappedWeek(app.date, app.minutes, isoWeekday(app.date));
  const weekStart = input.weekStart ?? auto.weekStart;
  const end = addDays(weekStart, 6);
  const through = end < app.date ? end : app.date;
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter((d) => d <= through);
  return wrapWeek({
    weekStart,
    through,
    scores: days.map((d) => scoreOn(d, input.profile, input.merged, input.state, input.timeZone)),
    meals: [...input.merged.meals.values()],
    timeZone: input.timeZone,
    sleep: Object.values(input.checkins).map((c) => ({ date: c.date, hours: c.hours })),
    sleepMin: sleepNeed(ageOn(input.profile.birthDate, app.date)).min,
  });
}

/** "Nov 23 to 29". */
export function wrappedRange(weekStart: LocalDate): string {
  const end = addDays(weekStart, 6);
  const part = (d: LocalDate) => ({ month: copy.months[Number(d.slice(5, 7)) - 1] ?? '', day: Number(d.slice(8, 10)) });
  const a = part(weekStart);
  const b = part(end);
  return copy.wrapped.range(a.month, a.day, b.month, b.day);
}

export const wrappedSeenStore = createStore<{ userId: string | null; weeks: LocalDate[] }>({ userId: null, weeks: [] });
let loading: Promise<void> | null = null;

export function loadWrappedSeen(): Promise<void> {
  const userId = currentUserId();
  if (!userId || wrappedSeenStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let weeks: LocalDate[] = [];
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      weeks = Array.isArray(parsed) ? parsed.filter((w): w is LocalDate => typeof w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w)) : [];
    } catch {
      // start over
    }
    wrappedSeenStore.set({ userId, weeks });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

export function useWrappedSeen(): { loaded: boolean; weeks: LocalDate[] } {
  const state = useStore(wrappedSeenStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadWrappedSeen();
  }, [userId]);
  return state.userId === userId ? { loaded: true, weeks: state.weeks } : { loaded: false, weeks: [] };
}

export async function markWrappedSeen(weekStart: LocalDate): Promise<void> {
  await loadWrappedSeen();
  const userId = currentUserId();
  const { weeks } = wrappedSeenStore.get();
  if (weeks.includes(weekStart)) return;
  const next = [weekStart, ...weeks].slice(0, KEEP);
  wrappedSeenStore.set({ userId, weeks: next });
  if (userId) await AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

export async function clearWrappedSeen(userId: string | null, options: { erase: boolean }): Promise<void> {
  wrappedSeenStore.set({ userId: null, weeks: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
