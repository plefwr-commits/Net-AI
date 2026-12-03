// Good morning check-ins (Stage 23), kept on this phone for each user: each
// app day's sleep (hours and how it felt), the day picked (full, light or
// rest) and whether the steps are done. The last 60 days are kept, for the
// good-sleep streak and the week's average.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { addDays } from '@core/days.ts';
import { DAY_TYPES, type DayType, SLEEP_QUALITIES, type SleepEntry, type SleepQuality } from '@core/dayCheckin.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/day-checkin/v1';
const KEEP_DAYS = 60;
const key = (userId: string) => `${KEY}/${userId}`;

export interface DayCheckin {
  date: LocalDate;
  quality: SleepQuality;
  hours: number;
  dayType: DayType;
  /** Minutes after midnight they checked in (taken as when they woke). */
  wakeMinutes: number;
  stepsDone: boolean;
}

export const checkinStore = createStore<{ userId: string | null; days: Record<LocalDate, DayCheckin> }>({ userId: null, days: {} });

function parse(value: unknown): Record<LocalDate, DayCheckin> {
  if (!value || typeof value !== 'object') return {};
  const out: Record<LocalDate, DayCheckin> = {};
  for (const v of Object.values(value as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const c = v as Record<string, unknown>;
    if (typeof c.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) continue;
    if (!(SLEEP_QUALITIES as readonly unknown[]).includes(c.quality) || !(DAY_TYPES as readonly unknown[]).includes(c.dayType)) continue;
    if (typeof c.hours !== 'number' || c.hours < 0 || c.hours > 24) continue;
    out[c.date] = {
      date: c.date,
      quality: c.quality as SleepQuality,
      hours: c.hours,
      dayType: c.dayType as DayType,
      wakeMinutes: typeof c.wakeMinutes === 'number' ? c.wakeMinutes : 7 * 60,
      stepsDone: c.stepsDone === true,
    };
  }
  return out;
}

let loading: Promise<void> | null = null;

export function loadCheckins(): Promise<void> {
  const userId = currentUserId();
  if (!userId || checkinStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    let days: Record<LocalDate, DayCheckin> = {};
    try {
      days = raw ? parse(JSON.parse(raw)) : {};
    } catch {
      // start over
    }
    checkinStore.set({ userId, days });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(days: Record<LocalDate, DayCheckin>): void {
  const userId = currentUserId();
  checkinStore.set({ userId, days });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(days)).catch(() => {});
}

export function useCheckins(): Record<LocalDate, DayCheckin> {
  const state = useStore(checkinStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadCheckins();
  }, [userId]);
  return state.userId === userId ? state.days : {};
}

export async function saveCheckin(c: Omit<DayCheckin, 'stepsDone'>): Promise<void> {
  await loadCheckins();
  const from = addDays(c.date, -KEEP_DAYS);
  const kept = Object.fromEntries(Object.entries(checkinStore.get().days).filter(([d]) => d >= from && d !== c.date));
  const before = checkinStore.get().days[c.date];
  save({ ...kept, [c.date]: { ...c, stepsDone: before?.stepsDone ?? false } });
  track('day_checkin_done', { day: c.dayType, hours: c.hours, quality: c.quality });
}

export async function setStepsDone(date: LocalDate, done: boolean): Promise<void> {
  await loadCheckins();
  const c = checkinStore.get().days[date];
  if (!c) return;
  save({ ...checkinStore.get().days, [date]: { ...c, stepsDone: done } });
}

export function sleepEntries(days: Record<LocalDate, DayCheckin>): SleepEntry[] {
  return Object.values(days).map((c) => ({ date: c.date, hours: c.hours, quality: c.quality }));
}

export async function clearCheckins(userId: string | null, options: { erase: boolean }): Promise<void> {
  checkinStore.set({ userId: null, days: {} });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
