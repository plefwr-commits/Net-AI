// Badges on the phone: the best tier shown per badge (kept per user, so a tier
// is never taken back), and the queue of new ones to celebrate. The first time
// a phone sees a user's badges they are recorded quietly: old progress is not
// celebrated all at once.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Badge, BadgeKey } from '@core/badges.ts';

import { track } from '@/analytics/index.ts';
import { createStore } from '@/state/store.ts';

const KEY = 'net-ai/badges-shown/v1';

export type KeptTiers = Partial<Record<BadgeKey, number>>;

/** The best tier shown per badge, for the user whose badges are loaded. */
export const keptBadgesStore = createStore<KeptTiers>({});
/** New tiers waiting to be celebrated, oldest first. */
export const badgeQueueStore = createStore<{ key: BadgeKey; tier: number }[]>([]);

let loadedFor: string | null = null;
let known = false;

async function load(userId: string): Promise<KeptTiers | null> {
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    return raw ? (JSON.parse(raw) as KeptTiers) : null;
  } catch {
    return null;
  }
}

async function save(userId: string, tiers: KeptTiers): Promise<void> {
  keptBadgesStore.set(tiers);
  try {
    await AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify(tiers));
  } catch {
    // best effort: worst case a badge is celebrated twice
  }
}

/** Called with the badges from Home's real data. */
export async function noteBadges(userId: string | null, badges: readonly Badge[]): Promise<void> {
  if (!userId) return;
  if (loadedFor !== userId) {
    loadedFor = userId;
    const stored = await load(userId);
    known = stored !== null;
    keptBadgesStore.set(stored ?? {});
  }
  const kept = keptBadgesStore.get();
  const next: KeptTiers = { ...kept };
  const fresh: { key: BadgeKey; tier: number }[] = [];
  for (const b of badges) {
    if (b.tier > (kept[b.key] ?? 0)) {
      next[b.key] = b.tier;
      if (known) fresh.push({ key: b.key, tier: b.tier });
    }
  }
  if (!known) {
    known = true;
    await save(userId, next);
    return;
  }
  if (fresh.length === 0) return;
  await save(userId, next);
  badgeQueueStore.set((q) => [...q, ...fresh]);
  for (const f of fresh) track('badge_earned', { badge: f.key, tier: f.tier });
}

export function shiftBadgeQueue(): void {
  badgeQueueStore.set((q) => q.slice(1));
}

export function resetBadgeState(): void {
  loadedFor = null;
  known = false;
  keptBadgesStore.set({});
  badgeQueueStore.set([]);
}
