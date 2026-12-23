// Women part 2: small kindnesses, kept on the phone. Which kind things they did,
// the days they took a slow breath, and the good things they wrote down. Never
// sent anywhere, not even as an analytics event, and erased with the account.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cleanKindDay, cleanNote, type KindDay, kindDay, type KindKey, withKindDay } from '@core/kindness.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/kind/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface KindData {
  /** Newest first; only days with something in them. */
  days: KindDay[];
  /** How many times they asked for another idea, and on which day. */
  turn: { date: LocalDate; n: number } | null;
  /** Three seconds in and four out, for anyone short of breath. */
  shortBreaths: boolean;
}

export interface KindState extends KindData {
  userId: string | null;
}

const EMPTY: KindData = { days: [], turn: null, shortBreaths: false };

export const kindStore = createStore<KindState>({ userId: null, ...EMPTY });

function parse(raw: string | null): KindData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const turn = v.turn as Record<string, unknown> | null | undefined;
    return {
      days: (Array.isArray(v.days) ? v.days : [])
        .map(cleanKindDay)
        .filter((d): d is KindDay => d !== null)
        .sort((a, b) => b.date.localeCompare(a.date)),
      turn: turn && typeof turn.date === 'string' && Number.isInteger(turn.n) && (turn.n as number) >= 0 ? { date: turn.date, n: turn.n as number } : null,
      shortBreaths: v.shortBreaths === true,
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadKind(): Promise<void> {
  const userId = currentUserId();
  if (!userId || kindStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    kindStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: KindData): void {
  const userId = currentUserId();
  kindStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

function data(): KindData {
  const { days, turn, shortBreaths } = kindStore.get();
  return { days, turn, shortBreaths };
}

/** `loaded` is false until this account's days have been read, so nothing flashes on and off. */
export function useKind(): KindData & { loaded: boolean } {
  const state = useStore(kindStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadKind();
  }, [userId]);
  return state.userId === userId && userId !== null ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

/** How many times they asked for another idea today. */
export const turnOf = (data: KindData, today: LocalDate): number => (data.turn?.date === today ? data.turn.n : 0);

async function change(date: LocalDate, patch: Partial<Omit<KindDay, 'date'>>, today: LocalDate): Promise<void> {
  await loadKind();
  const now = data();
  save({ ...now, days: withKindDay(now.days, date, patch, today) });
}

export const doKindThing = (today: LocalDate, kind: KindKey): Promise<void> => change(today, { kind }, today);
export const undoKindThing = (today: LocalDate): Promise<void> => change(today, { kind: null }, today);
export const saveGoodThing = (today: LocalDate, text: string): Promise<void> => change(today, { note: cleanNote(text) }, today);
export const deleteGoodThing = (date: LocalDate, today: LocalDate): Promise<void> => change(date, { note: null }, today);

/** Marks a slow breath. True when it brought today's first flower. */
export async function saveBreath(today: LocalDate): Promise<boolean> {
  await loadKind();
  const before = kindDay(kindStore.get().days, today);
  if (!before.breath) await change(today, { breath: true }, today);
  return !before.kind && !before.breath && !before.note;
}

export async function anotherIdea(today: LocalDate): Promise<void> {
  await loadKind();
  const now = data();
  save({ ...now, turn: { date: today, n: turnOf(now, today) + 1 } });
}

export async function setShortBreaths(shortBreaths: boolean): Promise<void> {
  await loadKind();
  save({ ...data(), shortBreaths });
}

export async function clearKind(userId: string | null, options: { erase: boolean }): Promise<void> {
  kindStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
