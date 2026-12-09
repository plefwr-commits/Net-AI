// Stage 46: the GLP-1 companion's settings, tummy checks and shield days. Kept
// on this phone for each account and never sent anywhere, not even as an
// analytics event: taking a medicine is private. Coach only hears about it in
// the moment it's asked something.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { addDays } from '@core/days.ts';
import { cleanTummyLog, type CoachGlp1, daysSinceShot, type Glp1Form, GLP1_FORMS, TUMMY_KEEP_DAYS, type TummyKind, type TummyLog, withTummy } from '@core/glp1.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/glp1/v1';
const key = (userId: string) => `${KEY}/${userId}`;
/** Shield days kept (enough for a month of dots). */
const SHIELD_KEEP_DAYS = 35;

export interface Glp1Data {
  on: boolean;
  form: Glp1Form | null;
  /** The weekly shot's day, 1 (Monday) to 7 (Sunday). */
  shotDay: number | null;
  tummy: TummyLog[];
  /** Days the shield went up, newest first. */
  shieldDays: LocalDate[];
}

export interface Glp1State extends Glp1Data {
  userId: string | null;
}

const EMPTY: Glp1Data = { on: false, form: null, shotDay: null, tummy: [], shieldDays: [] };

export const glp1Store = createStore<Glp1State>({ userId: null, ...EMPTY });

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function parse(raw: string | null): Glp1Data {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const form = typeof v.form === 'string' && (GLP1_FORMS as readonly string[]).includes(v.form) ? (v.form as Glp1Form) : null;
    const shotDay = typeof v.shotDay === 'number' && Number.isInteger(v.shotDay) && v.shotDay >= 1 && v.shotDay <= 7 ? v.shotDay : null;
    return {
      on: v.on === true,
      form,
      shotDay,
      tummy: (Array.isArray(v.tummy) ? v.tummy : []).map(cleanTummyLog).filter((l): l is TummyLog => l !== null),
      shieldDays: (Array.isArray(v.shieldDays) ? v.shieldDays : []).filter(isDate),
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadGlp1(): Promise<void> {
  const userId = currentUserId();
  if (!userId || glp1Store.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    glp1Store.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: Glp1Data): void {
  const userId = currentUserId();
  glp1Store.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

function data(): Glp1Data {
  const { on, form, shotDay, tummy, shieldDays } = glp1Store.get();
  return { on, form, shotDay, tummy, shieldDays };
}

export function useGlp1(): Glp1Data {
  const state = useStore(glp1Store);
  const userId = currentUserId();
  useEffect(() => {
    void loadGlp1();
  }, [userId]);
  return state.userId === userId ? state : EMPTY;
}

/** Turns the companion on or off, or changes how the medicine is taken. */
export async function setGlp1(change: Partial<Pick<Glp1Data, 'on' | 'form' | 'shotDay'>>): Promise<void> {
  await loadGlp1();
  const next = { ...data(), ...change };
  if (next.form !== 'weekly') next.shotDay = null;
  save(next);
}

/** Today's tummy check (an empty list is "all good"). A new one replaces today's. */
export async function checkTummy(date: LocalDate, kinds: TummyKind[]): Promise<void> {
  await loadGlp1();
  const now = data();
  save({ ...now, tummy: withTummy(now.tummy, { date, kinds }, addDays(date, -TUMMY_KEEP_DAYS)) });
}

/**
 * Records the shield going up today. True only the first time each day, so it's
 * celebrated once, wherever it's first seen (Home's card or the companion).
 */
export function markShieldUp(date: LocalDate): boolean {
  const state = glp1Store.get();
  if (!state.userId || state.userId !== currentUserId() || state.shieldDays.includes(date)) return false;
  const keepFrom = addDays(date, -SHIELD_KEEP_DAYS);
  save({ ...data(), shieldDays: [date, ...state.shieldDays].filter((d) => d >= keepFrom).sort((a, b) => b.localeCompare(a)) });
  return true;
}

/** What Coach is told when it's asked something (and only while the companion is on): never a dose. */
export function coachGlp1(data: Pick<Glp1Data, 'on' | 'form' | 'shotDay' | 'tummy'>, today: LocalDate): CoachGlp1 | null {
  if (!data.on || !data.form) return null;
  return {
    form: data.form,
    dayAfterShot: data.form === 'weekly' && data.shotDay !== null ? daysSinceShot(today, data.shotDay) : null,
    tummy: data.tummy.find((t) => t.date === today)?.kinds ?? [],
  };
}

export async function clearGlp1(userId: string | null, options: { erase: boolean }): Promise<void> {
  glp1Store.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
