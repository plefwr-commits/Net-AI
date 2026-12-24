// Better help 3: where she is in a pregnancy or with a new baby, and how her
// body felt each day. Kept on this phone for each account and never sent
// anywhere: not to Coach, and not as an analytics event. What her stage asks of
// food (more of it, and only what's safe) is put on the profile the app reads.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { babyNow, type BabyDay, type BabyNow, type BabyPlan, type BabySign, cleanBabyDay, cleanBabyPlan, pregnancyRules, stageKcal, withBabyDay } from '@core/baby.ts';
import { toAppDay } from '@core/days.ts';
import type { HelpTopic } from '@core/feelGood.ts';
import type { LocalDate } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { setStageNumbers } from '@/profile/profile.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/baby/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export interface BabyData {
  plan: BabyPlan | null;
  /** Newest first. */
  days: BabyDay[];
}

export interface BabyState extends BabyData {
  userId: string | null;
}

const EMPTY: BabyData = { plan: null, days: [] };

export const babyStore = createStore<BabyState>({ userId: null, ...EMPTY });

function parse(raw: string | null): BabyData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return { plan: cleanBabyPlan(v.plan), days: (Array.isArray(v.days) ? v.days : []).map(cleanBabyDay).filter((d): d is BabyDay => d !== null) };
  } catch {
    return EMPTY;
  }
}

/** Puts today's stage on the profile. Called when it's read, when it changes, and when a new day starts. */
export function applyStage(today: LocalDate = toAppDay(Date.now(), deviceTimeZone()).date): void {
  const { plan } = babyStore.get();
  const careful = pregnancyRules(plan);
  setStageNumbers(careful === null ? null : { extraKcal: stageKcal(babyNow(plan, today)), carefulFood: careful });
}

let loading: Promise<void> | null = null;

export function loadBaby(): Promise<void> {
  const userId = currentUserId();
  if (!userId || babyStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    babyStore.set({ userId, ...parse(raw) });
    applyStage();
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's dates have been read, so nothing flashes on and off. */
export function useBaby(): BabyData & { loaded: boolean } {
  const state = useStore(babyStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadBaby();
  }, [userId]);
  return state.userId === userId && userId !== null ? { plan: state.plan, days: state.days, loaded: true } : { ...EMPTY, loaded: false };
}

async function save(change: Partial<BabyData>): Promise<void> {
  await loadBaby();
  const userId = currentUserId();
  const { plan, days } = { ...babyStore.get(), ...change };
  babyStore.set({ userId, plan, days });
  if (userId) await AsyncStorage.setItem(key(userId), JSON.stringify({ plan, days })).catch(() => {});
}

/** Where she is now. Null starts over. A pregnancy that ended keeps no date and no signs. */
export async function setBabyPlan(plan: BabyPlan | null): Promise<void> {
  await save(plan?.kind === 'ended' ? { plan, days: [] } : { plan });
  applyStage();
}

/** How her body feels today; a second answer replaces the first. */
export async function saveBabyDay(date: LocalDate, signs: BabySign[]): Promise<void> {
  await loadBaby();
  await save({ days: withBabyDay(babyStore.get().days, { date, signs }) });
}

/**
 * Where she is, for Today, the check-in and the foods. Null until she has said,
 * once the page is put away, when she hasn't chosen this help, and while her
 * plan says she isn't pregnant: the weeks never go on counting past that.
 */
export function followedBaby(plan: BabyPlan | null, topics: readonly HelpTopic[], profile: { pregnantOrBreastfeeding: boolean }, today: LocalDate): Exclude<BabyNow, { kind: 'ended' }> | null {
  const now = topics.includes('baby') ? babyNow(plan, today) : null;
  if (!now || now.kind === 'ended') return null;
  if (now.kind === 'expecting') return profile.pregnantOrBreastfeeding ? now : null;
  return now.active ? now : null;
}

export async function clearBaby(userId: string | null, options: { erase: boolean }): Promise<void> {
  babyStore.set({ userId: null, ...EMPTY });
  setStageNumbers(null);
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
