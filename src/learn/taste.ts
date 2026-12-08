// What the app has learned (Stage 21), on the phone: worked out from Home's
// data whenever it's needed, never stored. Two small things are kept per user
// on this phone: whether learning is on (it is unless turned off), and which
// insights have been seen, so a new one can say "I noticed something".

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { emptyServerSnapshot, mergeLocal } from '@core/homeSnapshot.ts';
import { insightKeys, learnTaste, type ProteinKey, type Taste, type TasteHints, tasteHints } from '@core/taste.ts';

import { currentUserId } from '@/auth/session.ts';
import { homeDataStore, useHomeData } from '@/home/homeData.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox, useOutboxOps } from '@/offline/index.ts';
import { createStore, useStore } from '@/state/store.ts';

const ON_KEY = 'net-ai/learning/v1';
const SEEN_KEY = 'net-ai/learned-seen/v1';

interface LearnState {
  userId: string | null;
  on: boolean;
  seen: ReadonlySet<string>;
}

export const learnStore = createStore<LearnState>({ userId: null, on: true, seen: new Set() });

export async function loadLearning(): Promise<void> {
  const userId = currentUserId();
  if (!userId || learnStore.get().userId === userId) return;
  const [on, seen] = await Promise.all([
    AsyncStorage.getItem(`${ON_KEY}/${userId}`).catch(() => null),
    AsyncStorage.getItem(`${SEEN_KEY}/${userId}`).catch(() => null),
  ]);
  let seenKeys: string[] = [];
  try {
    const parsed: unknown = seen ? JSON.parse(seen) : [];
    if (Array.isArray(parsed)) seenKeys = parsed.filter((k): k is string => typeof k === 'string');
  } catch {
    // start over
  }
  learnStore.set({ userId, on: on !== '0', seen: new Set(seenKeys) });
}

export async function setLearning(on: boolean): Promise<void> {
  const userId = currentUserId();
  learnStore.set((prev) => ({ ...prev, userId, on }));
  if (userId) await AsyncStorage.setItem(`${ON_KEY}/${userId}`, on ? '1' : '0').catch(() => {});
}

/** Marks every insight shown as seen (the "New" badges and Home's card go). */
export async function markInsightsSeen(keys: readonly string[]): Promise<void> {
  const userId = currentUserId();
  const seen = new Set([...learnStore.get().seen, ...keys]);
  learnStore.set((prev) => ({ ...prev, userId, seen }));
  if (userId) await AsyncStorage.setItem(`${SEEN_KEY}/${userId}`, JSON.stringify([...seen])).catch(() => {});
}

function tasteFrom(server: Parameters<typeof mergeLocal>[0] | null, ops: Parameters<typeof mergeLocal>[1]): Taste {
  const timeZone = deviceTimeZone();
  const merged = mergeLocal(server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone);
  return learnTaste({ meals: [...merged.meals.values()], workouts: [...merged.workouts.values()], cookbook: merged.cookbook, timeZone });
}

/** What the app has learned, whether it's on, and the insights not seen yet. */
export function useTaste(): { taste: Taste; on: boolean; unseen: string[]; loaded: boolean } {
  const data = useHomeData();
  const ops = useOutboxOps();
  const learn = useStore(learnStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadLearning();
  }, [userId]);
  const taste = tasteFrom(data.server, ops);
  const loaded = learn.userId === userId;
  const unseen = loaded ? insightKeys(taste).filter((k) => !learn.seen.has(k)) : [];
  return { taste, on: learn.on, unseen, loaded };
}

/** The hints a suggestion request may carry (fixed keys only), or null when learning is off or there's nothing yet. */
export function currentTasteHints(): TasteHints | null {
  if (!learnStore.get().on) return null;
  const hints = tasteHints(tasteFrom(homeDataStore.get().server, getOutbox()?.ops() ?? []));
  return hints.proteins.length || hints.styles.length || hints.move ? hints : null;
}

/** The proteins they log most, for picking dishes away from a screen (reminders); [] when learning is off. */
export function currentTasteLikes(): ProteinKey[] {
  if (!learnStore.get().on) return [];
  return tasteFrom(homeDataStore.get().server, getOutbox()?.ops() ?? []).proteins.map((p) => p.key);
}

/** Forgets the switch and the seen insights in memory (sign out), and on the phone when the account is deleted. */
export async function clearLearning(userId: string | null, options: { erase: boolean }): Promise<void> {
  learnStore.set({ userId: null, on: true, seen: new Set() });
  if (userId && options.erase) {
    await AsyncStorage.multiRemove([`${ON_KEY}/${userId}`, `${SEEN_KEY}/${userId}`]).catch(() => {});
  }
}
