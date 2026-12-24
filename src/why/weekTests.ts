// "Test this for 7 days": her tests, with her ticks and what each one said. Kept
// on this phone for each account and never sent anywhere: not to Coach, and not
// as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import { type ChangeKey, cleanTest, currentTest, TESTS_KEPT, type TestVerdict, type WeekTest } from '@core/weekTest.ts';
import type { ClueKey } from '@core/why.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/week-tests/v1';
const key = (userId: string) => `${KEY}/${userId}`;

/** Newest first. */
export const weekTestStore = createStore<{ userId: string | null; tests: WeekTest[] }>({ userId: null, tests: [] });

let loading: Promise<void> | null = null;

function parse(raw: string | null): WeekTest[] {
  try {
    const v = raw ? (JSON.parse(raw) as { tests?: unknown }) : null;
    return (Array.isArray(v?.tests) ? v.tests : []).map(cleanTest).filter((x): x is WeekTest => x !== null);
  } catch {
    return [];
  }
}

export function loadWeekTests(): Promise<void> {
  const userId = currentUserId();
  if (!userId || weekTestStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    weekTestStore.set({ userId, tests: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's tests have been read, so nothing flashes on and off. */
export function useWeekTests(): { tests: readonly WeekTest[]; loaded: boolean } {
  const state = useStore(weekTestStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadWeekTests();
  }, [userId]);
  return state.userId === userId && userId !== null ? { tests: state.tests, loaded: true } : { tests: [], loaded: false };
}

async function change(next: (tests: readonly WeekTest[]) => WeekTest[]): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  await loadWeekTests();
  const tests = next(weekTestStore.get().tests).slice(0, TESTS_KEPT);
  weekTestStore.set({ userId, tests });
  await AsyncStorage.setItem(key(userId), JSON.stringify({ tests })).catch(() => {});
}

/** Changes the test that's going now, if there is one. */
const changeCurrent = (patch: (test: WeekTest) => Partial<WeekTest>) =>
  change((tests) => {
    const now = currentTest(tests);
    return tests.map((t) => (t === now ? { ...t, ...patch(t) } : t));
  });

/** Starts one: its 7 days begin tomorrow, or tonight for something to do at night. One at a time. */
export const startTest = (what: { change: ChangeKey; dim: FeelGoodDim; clue: ClueKey | null }, today: LocalDate): Promise<void> =>
  change((tests) => [{ ...what, asked: today, more: null, did: {}, remind: false, verdict: null }, ...tests.filter((t) => t.verdict !== null)]);

/** Whether she did it on a day, whatever the phone could tell. */
export const tickDay = (date: LocalDate, did: boolean): Promise<void> => changeCurrent((t) => ({ did: { ...t.did, [date]: did } }));

/** The one going now is forgotten, not scored. */
export const stopTest = (): Promise<void> => change((tests) => tests.filter((t) => t.verdict !== null));

/** She has seen what it says. */
export const seeTest = (verdict: TestVerdict): Promise<void> => changeCurrent(() => ({ verdict }));

/** 7 more days of the test she has just seen, from tomorrow (or tonight). */
export const addWeek = (today: LocalDate): Promise<void> =>
  change((tests) => tests.map((t, i) => (i === 0 && t.verdict !== null && t.more === null ? { ...t, more: today, verdict: null } : t)));

export const remindOfTest = (remind: boolean): Promise<void> => changeCurrent(() => ({ remind }));

export async function clearWeekTests(userId: string | null, options: { erase: boolean }): Promise<void> {
  weekTestStore.set({ userId: null, tests: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
