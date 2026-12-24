// Stage 54: the first week, kept on this phone for each account. It starts when
// setup finishes; with no record (anyone who set up before Stage 54, or signed
// in on a new phone) everything is open. Read at app start, so Home never shows
// a game for a moment and then takes it away. What someone has tried is only
// ever kept here, never sent.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import {
  cleanFirstWeek,
  FIRST_WEEK_DAYS,
  firstWeekDay,
  type FirstWeekRecord,
  firstWeekNow,
  type FirstWeekView,
  markCelebrated,
  markTried,
  newFirstWeek,
  openEarly,
  skipFirstWeek,
  type TipKey,
  type UnlockKey,
} from '@core/firstWeek.ts';
import { toAppDay } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import type { FeedKey } from '@/home/feedOrder.ts';
import { appNow, deviceTimeZone } from '@/lib/time.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/first-week/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface FirstWeekState {
  userId: string | null;
  record: FirstWeekRecord | null;
}

/** The Home cards that arrive with each game. Everything else on Home is there from day 1. */
export const CARD_UNLOCK: Partial<Record<FeedKey, UnlockKey>> = {
  quests: 'quests',
  challenge: 'quests',
  muscle: 'quests',
  crew: 'wrapped',
  wrapped: 'wrapped',
  season: 'wrapped',
};

export const firstWeekStore = createStore<FirstWeekState>({ userId: null, record: null });

function parse(raw: string | null): FirstWeekRecord | null {
  if (!raw) return null;
  try {
    return cleanFirstWeek(JSON.parse(raw));
  } catch {
    return null;
  }
}

let loading: Promise<void> | null = null;

export function loadFirstWeek(): Promise<void> {
  const userId = currentUserId();
  if (!userId || firstWeekStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    // A start made while this was reading wins.
    if (firstWeekStore.get().userId !== userId) firstWeekStore.set({ userId, record: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(record: FirstWeekRecord): void {
  const userId = currentUserId();
  firstWeekStore.set({ userId, record });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
}

/** The record for whoever is signed in now; null when there's none (or before it's read). */
function current(): FirstWeekRecord | null {
  const state = firstWeekStore.get();
  return state.userId === currentUserId() ? state.record : null;
}

/** Setup is done: day 1 starts today. Never restarts a first week this account already has on this phone. */
export async function startFirstWeek(today: LocalDate = appNow().date): Promise<void> {
  await loadFirstWeek();
  if (!currentUserId() || current()) return;
  save(newFirstWeek(today));
  track('first_week_started');
}

/** What's open today, from the record (everything, when there's no first week). */
export function useFirstWeek(today: LocalDate): FirstWeekView {
  const state = useStore(firstWeekStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadFirstWeek();
  }, [userId]);
  return firstWeekNow(state.userId === userId ? state.record : null, today);
}

/** Whether this account is in its first seven days, with the tour showing or hidden. */
export function useNewHere(today: LocalDate): boolean {
  const state = useStore(firstWeekStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadFirstWeek();
  }, [userId]);
  const record = state.userId === userId ? state.record : null;
  return record !== null && firstWeekDay(record, today) <= FIRST_WEEK_DAYS;
}

/** A screen the tour points at was opened, from the tour or any other way. */
export function noteTried(tip: TipKey, today: LocalDate = appNow().date): void {
  const record = current();
  if (!record) return;
  const next = markTried(record, tip, today);
  if (next !== record) save(next);
}

/** For the screens the tour points at. */
export function useTried(tip: TipKey): void {
  useEffect(() => {
    void loadFirstWeek().then(() => noteTried(tip));
  }, [tip]);
}

/** "Can't wait? Open it now": the next game opens before its day. */
export function openNextEarly(today: LocalDate): UnlockKey | null {
  const record = current();
  if (!record) return null;
  const result = openEarly(record, today);
  if (!result.opened) return null;
  save(result.record);
  track('first_week_unlocked', { key: result.opened, early: true });
  return result.opened;
}

/** The unlock celebration was shown (or closed). */
export function celebrateFirstWeek(today: LocalDate): void {
  const record = current();
  if (!record) return;
  const view = firstWeekNow(record, today);
  if (view.fresh.length === 0 && !view.graduate) return;
  save(markCelebrated(record, today));
  for (const k of view.fresh) track('first_week_unlocked', { key: k, early: false });
  if (view.graduate) track('first_week_done', { early: record.early.length });
}

/** "I know my way around": the tour goes away and the games are open. */
export function skipToEverything(today: LocalDate): void {
  const record = current();
  if (!record || record.skipped) return;
  save(skipFirstWeek(record));
  track('first_week_skipped', { day: firstWeekNow(record, today).day ?? 0 });
}

/**
 * A guest joined an account: their first week goes with them, unless the
 * account already has one on this phone or was set up before the guest's week
 * started (someone who already knows the app keeps everything open).
 */
export async function moveFirstWeek(guestId: string, userId: string, accountCreatedAt: string | null): Promise<void> {
  const record = parse(await AsyncStorage.getItem(key(guestId)).catch(() => null));
  const theirs = parse(await AsyncStorage.getItem(key(userId)).catch(() => null));
  const accountOlder = accountCreatedAt !== null && toAppDay(accountCreatedAt, deviceTimeZone()).date < (record?.start ?? '');
  if (record && !theirs && !accountOlder) await AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
  await AsyncStorage.removeItem(key(guestId)).catch(() => {});
  firstWeekStore.set({ userId: null, record: null });
  await loadFirstWeek();
}

export async function clearFirstWeek(userId: string | null, options: { erase: boolean }): Promise<void> {
  firstWeekStore.set({ userId: null, record: null });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
