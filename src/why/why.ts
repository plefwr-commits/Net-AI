// Why do I feel like this?: what she said about each clue ("Sounds right" or "Not
// this time"). Kept on this phone for each account and never sent anywhere: not
// to Coach, and not as an analytics event. Everything else on the page is worked
// out from what the phone already has, and isn't kept.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import type { FeelGoodDim } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';
import { type ClueKey, cleanVote, type WhyVote, withVote } from '@core/why.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/why/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const whyStore = createStore<{ userId: string | null; votes: WhyVote[] }>({ userId: null, votes: [] });

let loading: Promise<void> | null = null;

/** The cards she turned over since the app was opened, so they stay face up when she comes back to the page. Never kept anywhere. */
const turnedStore = createStore<ReadonlySet<string>>(new Set());
export const clueID = (date: LocalDate, dim: FeelGoodDim, clue: ClueKey) => `${date}/${dim}/${clue}`;
export const turnedOver = (id: string) => turnedStore.set((was) => new Set([...was, id]));
export const useTurned = (): ReadonlySet<string> => useStore(turnedStore);

function parse(raw: string | null): WhyVote[] {
  try {
    const v = raw ? (JSON.parse(raw) as { votes?: unknown }) : null;
    return (Array.isArray(v?.votes) ? v.votes : []).map(cleanVote).filter((x): x is WhyVote => x !== null);
  } catch {
    return [];
  }
}

export function loadWhy(): Promise<void> {
  const userId = currentUserId();
  if (!userId || whyStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    whyStore.set({ userId, votes: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's answers have been read, so nothing flashes on and off. */
export function useWhyVotes(): { votes: readonly WhyVote[]; loaded: boolean } {
  const state = useStore(whyStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadWhy();
  }, [userId]);
  return state.userId === userId && userId !== null ? { votes: state.votes, loaded: true } : { votes: [], loaded: false };
}

/** What she says about a clue today. `yes: null` takes it back. */
export async function saveVote(vote: Omit<WhyVote, 'yes'> & { yes: boolean | null }): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  if (whyStore.get().userId !== userId) await loadWhy();
  const votes = withVote(whyStore.get().votes, vote);
  whyStore.set({ userId, votes });
  await AsyncStorage.setItem(key(userId), JSON.stringify({ votes })).catch(() => {});
}

export async function clearWhy(userId: string | null, options: { erase: boolean }): Promise<void> {
  whyStore.set({ userId: null, votes: [] });
  turnedStore.set(new Set());
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
