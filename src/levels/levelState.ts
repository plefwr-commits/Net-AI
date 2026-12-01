// Levels on the phone: the "+XP" a log earned, and the level-up celebration,
// shown once per level. The highest level celebrated is kept on the device per
// user, so a reinstall or a cold start never celebrates an old level again
// (it is quietly recorded the first time instead).

import AsyncStorage from '@react-native-async-storage/async-storage';

import { track } from '@/analytics/index.ts';
import { createStore } from '@/state/store.ts';

const KEY = 'net-ai/level-seen/v1';

/** The latest XP gain, for the floating chip after a log. */
export const xpGainStore = createStore<{ amount: number; at: number } | null>(null);
/** A level waiting to be celebrated. */
export const levelUpStore = createStore<number | null>(null);

let seenXp: number | null = null;
let seenLevel: { userId: string; level: number } | null = null;

/** Called with the XP Home shows; the first value is the baseline, later rises are gains. */
export function noteXp(xp: number): void {
  if (seenXp !== null && xp > seenXp) xpGainStore.set({ amount: xp - seenXp, at: Date.now() });
  seenXp = xp;
}

async function storedLevel(userId: string): Promise<number | null> {
  if (seenLevel?.userId === userId) return seenLevel.level;
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const n = raw === null ? null : Number(raw);
    return n !== null && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

async function storeLevel(userId: string, level: number): Promise<void> {
  seenLevel = { userId, level };
  try {
    await AsyncStorage.setItem(`${KEY}/${userId}`, String(level));
  } catch {
    // best effort: worst case a level is celebrated twice
  }
}

/** Called with the level from Home's real data. Celebrates each new level once. */
export async function noteLevel(userId: string | null, level: number): Promise<void> {
  if (!userId) return;
  const before = await storedLevel(userId);
  if (before === null) {
    await storeLevel(userId, level);
    return;
  }
  if (level <= before) return;
  await storeLevel(userId, level);
  levelUpStore.set(level);
  track('level_up', { level });
}

/** Forgets the in-memory values (sign out, tests). */
export function resetLevelState(): void {
  seenXp = null;
  seenLevel = null;
  xpGainStore.set(null);
  levelUpStore.set(null);
}
