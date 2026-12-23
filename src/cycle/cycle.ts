// Stage 47: cycle-aware mode's settings, period starts and symptom checks.
// Kept on this phone for each account and never sent anywhere, not even as an
// analytics event. Coach only hears the phase and day in the moment it's asked
// something.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import {
  type BodySign,
  clampCycleDays,
  clampPeriodDays,
  cleanStarts,
  cleanSymptomLog,
  type CoachCycle,
  CYCLE_DAYS,
  type CycleNow,
  cycleNow,
  monthNeed,
  PERIOD_DAYS,
  type Symptom,
  SYMPTOM_KEEP_DAYS,
  type SymptomLog,
  withSigns,
  withSymptoms,
} from '@core/cycle.ts';
import { addDays } from '@core/days.ts';
import type { MonthDay } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/cycle/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface CycleData {
  on: boolean;
  /** The cycle length they set (used until the dates teach the app their own). */
  cycleDays: number;
  periodDays: number;
  /** Days a period started, newest first. */
  starts: LocalDate[];
  symptoms: SymptomLog[];
  /** The quiet phone note a couple of days before a likely period. Off until they ask for it. */
  note: boolean;
}

export interface CycleState extends CycleData {
  userId: string | null;
}

const EMPTY: CycleData = { on: false, cycleDays: CYCLE_DAYS.usual, periodDays: PERIOD_DAYS.usual, starts: [], symptoms: [], note: false };

export const cycleStore = createStore<CycleState>({ userId: null, ...EMPTY });

function parse(raw: string | null): CycleData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      on: v.on === true,
      cycleDays: typeof v.cycleDays === 'number' ? clampCycleDays(v.cycleDays) : CYCLE_DAYS.usual,
      periodDays: typeof v.periodDays === 'number' ? clampPeriodDays(v.periodDays) : PERIOD_DAYS.usual,
      starts: cleanStarts(v.starts),
      symptoms: (Array.isArray(v.symptoms) ? v.symptoms : []).map(cleanSymptomLog).filter((l): l is SymptomLog => l !== null),
      note: v.note === true,
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadCycle(): Promise<void> {
  const userId = currentUserId();
  if (!userId || cycleStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    cycleStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: CycleData): void {
  const userId = currentUserId();
  cycleStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

function data(): CycleData {
  const { on, cycleDays, periodDays, starts, symptoms, note } = cycleStore.get();
  return { on, cycleDays, periodDays, starts, symptoms, note };
}

/** `loaded` is false until this account's dates have been read, so nothing flashes on and off. */
export function useCycle(): CycleData & { loaded: boolean } {
  const state = useStore(cycleStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadCycle();
  }, [userId]);
  return state.userId === userId ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

/** Turns the mode or its phone note on or off, or changes the lengths they set. */
export async function setCycle(change: Partial<Pick<CycleData, 'on' | 'cycleDays' | 'periodDays' | 'note'>>): Promise<void> {
  await loadCycle();
  const next = { ...data(), ...change };
  save({ ...next, cycleDays: clampCycleDays(next.cycleDays), periodDays: clampPeriodDays(next.periodDays) });
}

/** A period started on this day (today, or a day they pick). */
export async function addStart(date: LocalDate): Promise<void> {
  await loadCycle();
  const now = data();
  save({ ...now, on: true, starts: cleanStarts([date, ...now.starts]) });
}

/** Takes back a start logged by mistake. */
export async function removeStart(date: LocalDate): Promise<void> {
  await loadCycle();
  const now = data();
  save({ ...now, starts: now.starts.filter((d) => d !== date) });
}

/** Today's symptom check (an empty list is "all good"). A new one replaces today's. */
export async function checkSymptoms(date: LocalDate, kinds: Symptom[]): Promise<void> {
  await loadCycle();
  const now = data();
  save({ ...now, symptoms: withSymptoms(now.symptoms, { date, kinds }, addDays(date, -SYMPTOM_KEEP_DAYS)) });
}

/** What the daily check-in heard about their body, kept with anything tapped on the cycle page today. */
export async function saveSigns(date: LocalDate, signs: readonly BodySign[]): Promise<void> {
  await loadCycle();
  await checkSymptoms(date, withSigns(data().symptoms.find((s) => s.date === date)?.kinds ?? [], signs));
}

/** Where they are in their cycle, or null: it's off, it has no recent date, or it's paused while pregnant or breastfeeding. */
export function followedCycle(cycle: CycleData, today: LocalDate, paused: boolean): CycleNow | null {
  if (!cycle.on || paused) return null;
  return cycleNow({ starts: cycle.starts, cycleDays: cycle.cycleDays, periodDays: cycle.periodDays, today });
}

/** What the cycle adds to today's foods: the signs they tapped and the time of the month. */
export function monthDay(cycle: CycleData, now: CycleNow | null, today: LocalDate): MonthDay | null {
  if (!now) return null;
  return { signs: cycle.symptoms.find((s) => s.date === today)?.kinds ?? [], need: monthNeed(now) };
}

/** What Coach is told when it's asked something (and only while the mode is on): the phase and day, never the dates. */
export function coachCycle(data: CycleData, today: LocalDate): CoachCycle | null {
  if (!data.on) return null;
  const now = cycleNow({ starts: data.starts, cycleDays: data.cycleDays, periodDays: data.periodDays, today });
  if (!now) return null;
  return { phase: now.phase, day: now.day, late: now.late, symptoms: data.symptoms.find((s) => s.date === today)?.kinds ?? [] };
}

export async function clearCycle(userId: string | null, options: { erase: boolean }): Promise<void> {
  cycleStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
