// Women part 1: feel-good tracking on the phone. Whether the daily check is on,
// what they'd like extra help with, and each day's answers. Kept on this phone
// for each account and never sent anywhere, not even as an analytics event.
// Energy, mood and tummy also go to the Food and feel lab (Stage 44), which
// lives on the phone too, so its patterns keep learning from the same taps.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { addDays } from '@core/days.ts';
import { cleanFeelGoodDay, cleanHelpTopics, feelGoodApplies, type FeelGoodDay, type FeelLevel, type HelpTopic, withFeelGoodDay } from '@core/feelGood.ts';
import type { FeelSlot } from '@core/feel.ts';
import type { LocalDate, Sex } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { setCycle } from '@/cycle/cycle.ts';
import { saveFeelCheck } from '@/feel/feel.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/feel-good/v1';
/** Answers older than this are dropped (the lab's patterns look back 60 days). */
export const FEEL_GOOD_KEEP_DAYS = 90;
const key = (userId: string) => `${KEY}/${userId}`;

export interface FeelGoodData {
  /** Null until they choose: women start with it on, men with it off. */
  on: boolean | null;
  topics: HelpTopic[];
  /** Today's one question about extra help was answered or put away, so it never asks again. */
  asked: boolean;
  /** Newest first. */
  days: FeelGoodDay[];
}

export interface FeelGoodState extends FeelGoodData {
  userId: string | null;
}

const EMPTY: FeelGoodData = { on: null, topics: [], asked: false, days: [] };

export const feelGoodStore = createStore<FeelGoodState>({ userId: null, ...EMPTY });

function parse(raw: string | null): FeelGoodData {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      on: typeof v.on === 'boolean' ? v.on : null,
      topics: cleanHelpTopics(v.topics),
      asked: v.asked === true,
      days: (Array.isArray(v.days) ? v.days : []).map(cleanFeelGoodDay).filter((d): d is FeelGoodDay => d !== null),
    };
  } catch {
    return EMPTY;
  }
}

let loading: Promise<void> | null = null;

export function loadFeelGood(): Promise<void> {
  const userId = currentUserId();
  if (!userId || feelGoodStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    feelGoodStore.set({ userId, ...parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

function save(next: FeelGoodData): void {
  const userId = currentUserId();
  feelGoodStore.set({ userId, ...next });
  if (userId) void AsyncStorage.setItem(key(userId), JSON.stringify(next)).catch(() => {});
}

function data(): FeelGoodData {
  const { on, topics, asked, days } = feelGoodStore.get();
  return { on, topics, asked, days };
}

/** `loaded` is false until this account's answers have been read, so nothing flashes on and off. */
export function useFeelGood(): FeelGoodData & { loaded: boolean } {
  const state = useStore(feelGoodStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadFeelGood();
  }, [userId]);
  return state.userId === userId && userId !== null ? { ...state, loaded: true } : { ...EMPTY, loaded: false };
}

/** Whether the daily check shows: what they chose, or how it starts for them. */
export function feelGoodOn(on: boolean | null, sex: Sex): boolean {
  return on ?? feelGoodApplies(sex);
}

export async function setFeelGoodOn(on: boolean): Promise<void> {
  await loadFeelGood();
  save({ ...data(), on });
}

/** What they'd like help with. Choosing their cycle turns cycle mode on. */
export async function setHelpTopics(topics: readonly HelpTopic[]): Promise<void> {
  await loadFeelGood();
  const before = data();
  save({ ...before, topics: cleanHelpTopics(topics), asked: true });
  if (topics.includes('cycle') && !before.topics.includes('cycle')) await setCycle({ on: true });
}

/** "Not now" on Today's question about extra help. The Health tab and Settings keep the way in. */
export async function putHelpAway(): Promise<void> {
  await loadFeelGood();
  save({ ...data(), asked: true });
}

/** Today asks about extra help once, of someone who has chosen none (setup's question was skipped, or came later than they did). */
export function askAboutHelp(data: Pick<FeelGoodData, 'topics' | 'asked'>, cycleOn: boolean): boolean {
  return !data.asked && data.topics.length === 0 && !cycleOn;
}

/** What shows as chosen. Cycle mode has a switch of its own, so its topic follows that. */
export function chosenTopics(topics: readonly HelpTopic[], options: readonly HelpTopic[], cycleOn: boolean): HelpTopic[] {
  return options.filter((t) => (t === 'cycle' ? cycleOn : topics.includes(t)));
}

/**
 * The rows of help on the Health tab: what they chose, or, for a woman who has
 * chosen nothing yet, the one that fits most (her cycle, or the baby page while
 * pregnant or breastfeeding).
 */
export function healthTopics(chosen: readonly HelpTopic[], options: readonly HelpTopic[], sex: Sex): HelpTopic[] {
  return chosen.length > 0 || sex === 'male' ? [...chosen] : options.slice(0, 1);
}

/** Settings: what they tap on and off. Taking the cycle back turns cycle mode off and keeps its dates. */
export async function changeHelpTopics(topics: readonly HelpTopic[], options: readonly HelpTopic[]): Promise<void> {
  await loadFeelGood();
  // What isn't offered right now (the cycle, while pregnant or breastfeeding) isn't touched.
  const hidden = data().topics.filter((t) => !options.includes(t));
  await setHelpTopics([...topics, ...hidden]);
  if (options.includes('cycle')) await setCycle({ on: topics.includes('cycle') });
}

/** Pregnant, breastfeeding or with a new baby: the gentle side of the app (how the Health score counts, the baby dishes). */
export function isExpecting(profile: { pregnantOrBreastfeeding?: boolean }, topics: readonly HelpTopic[] = feelGoodStore.get().topics): boolean {
  return profile.pregnantOrBreastfeeding === true || topics.includes('baby');
}

/** A pregnancy, a new baby, or perimenopause and after: the dishes made for those are in with the others. */
export function inHerStage(profile: { sex?: Sex; pregnantOrBreastfeeding?: boolean }, topics: readonly HelpTopic[] = feelGoodStore.get().topics): boolean {
  return profile.sex !== 'male' && (isExpecting(profile, topics) || topics.includes('perimenopause'));
}

/**
 * Whether suggested food keeps to what's safe while pregnant (nothing raw,
 * smoked or cold from the deli). She says so on the baby page; until then, it
 * goes by the profile and by asking for that help.
 */
export function carefulFood(profile: { pregnantOrBreastfeeding?: boolean; carefulFood?: boolean }, topics?: readonly HelpTopic[]): boolean {
  return profile.carefulFood ?? isExpecting(profile, topics);
}

/** Today's answers (a second check replaces the first), and the lab's share of them. */
export async function saveFeelGoodDay(day: FeelGoodDay, slot: FeelSlot): Promise<void> {
  await loadFeelGood();
  const now = data();
  save({ ...now, days: withFeelGoodDay(now.days, day, addDays(day.date, -FEEL_GOOD_KEEP_DAYS)) });
  await saveFeelCheck(day.date, slot, day.energy, day.mood, day.gut);
}

/** How each night felt, for the lab's sleep pattern on days without a good morning check-in. */
export function nightsOf(days: readonly FeelGoodDay[]): Record<LocalDate, FeelLevel> {
  return Object.fromEntries(days.map((d) => [d.date, d.sleep]));
}

export async function clearFeelGood(userId: string | null, options: { erase: boolean }): Promise<void> {
  feelGoodStore.set({ userId: null, ...EMPTY });
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
