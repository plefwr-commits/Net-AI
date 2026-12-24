// Today's gift on the phone: the day's one thing, the gifts waiting to be opened
// and the food cards inside the opened ones. Kept here for each account, never
// sent. The rules are in core/gift.ts and core/foodCards.ts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { cardFor, type CardKey, collection } from '@core/foodCards.ts';
import { cleanGifts, EMPTY_GIFTS, type GiftPick, type GiftRecord, type GiftThing, openGift } from '@core/gift.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { appNow } from '@/lib/time.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/gift/v1';
const key = (userId: string) => `${KEY}/${userId}`;

export const giftStore = createStore<{ userId: string | null; record: GiftRecord }>({ userId: null, record: EMPTY_GIFTS });

/** A gift that was just earned, while the app was open: Today says so once. */
export const giftReadyStore = createStore<GiftPick | null>(null);

/** What's being opened right now, for the full-screen moment. */
export interface OpeningGift {
  gift: GiftPick;
  /** Not one that waited from another day. */
  isToday: boolean;
  card: CardKey;
  isNew: boolean;
  held: number;
  total: number;
  /** Gifts still waiting after this one. */
  more: number;
}
export const openingStore = createStore<OpeningGift | null>(null);

function parse(raw: string | null): GiftRecord {
  try {
    return cleanGifts(raw ? JSON.parse(raw) : null);
  } catch {
    return EMPTY_GIFTS;
  }
}

let loading: Promise<void> | null = null;

export function loadGifts(): Promise<void> {
  const userId = currentUserId();
  if (!userId || giftStore.get().userId === userId) return Promise.resolve();
  loading ??= (async () => {
    const raw = await AsyncStorage.getItem(key(userId)).catch(() => null);
    giftStore.set({ userId, record: parse(raw) });
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** `loaded` is false until this account's gifts have been read, so nothing flashes on and off. */
export function useGifts(): { record: GiftRecord; loaded: boolean } {
  const state = useStore(giftStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadGifts();
  }, [userId]);
  return state.userId === userId && userId !== null ? { record: state.record, loaded: true } : { record: EMPTY_GIFTS, loaded: false };
}

/** What a family has for dinner is never counted anywhere. */
const PRIVATE: ReadonlySet<GiftThing> = new Set(['dinner']);

export function saveGifts(record: GiftRecord): void {
  const userId = currentUserId();
  if (!userId) return;
  const before = giftStore.get();
  giftStore.set({ userId, record });
  void AsyncStorage.setItem(key(userId), JSON.stringify(record)).catch(() => {});
  if (before.userId !== userId) return;
  const earned = record.waiting.find((g) => !before.record.waiting.some((w) => w.date === g.date));
  if (!earned) return;
  // It was picked as something to do, and now it's done. A day whose thing was
  // done before Today even asked (the app was closed) just has its gift ready.
  if (before.record.today?.date === earned.date) {
    giftReadyStore.set(earned);
    if (!PRIVATE.has(earned.thing)) track('quest_done', { quest: earned.thing });
  }
}

/** Opens the oldest waiting gift. The card is kept from this moment on, however the moment is closed. */
export function openNext(set: readonly CardKey[]): void {
  const { record } = giftStore.get();
  const gift = record.waiting[0];
  if (!gift || set.length === 0) return;
  const { card, isNew } = cardFor({ date: gift.date, set, opened: record.opened });
  const next = openGift(record, card);
  const { held, total } = collection(set, next.opened);
  saveGifts(next);
  giftReadyStore.set(null);
  openingStore.set({ gift, isToday: gift.date === appNow().date, card, isNew, held: held.length, total, more: next.waiting.length });
  playHaptic('select');
  playSound('open');
  track('quests_all_done');
}

/** Days whose gift was opened (the week's gold dots). */
export function openedDays(record: GiftRecord): Set<LocalDate> {
  return new Set(record.opened.map((g) => g.date));
}

/** A guest joined an account: their gifts and cards come along. */
export async function moveGifts(guestId: string, userId: string): Promise<void> {
  const [guest, theirs] = (await Promise.all([guestId, userId].map((id) => AsyncStorage.getItem(key(id)).catch(() => null)))).map(parse);
  const joined = cleanGifts({ today: guest.today ?? theirs.today, waiting: [...theirs.waiting, ...guest.waiting], opened: [...theirs.opened, ...guest.opened] });
  if (guest.opened.length > 0 || guest.waiting.length > 0) await AsyncStorage.setItem(key(userId), JSON.stringify(joined)).catch(() => {});
  await AsyncStorage.removeItem(key(guestId)).catch(() => {});
  giftStore.set({ userId: null, record: EMPTY_GIFTS });
  await loadGifts();
}

/** Sign out forgets them in memory (they're back at the next sign-in); Delete account erases them. */
export async function clearGifts(userId: string | null, options: { erase: boolean }): Promise<void> {
  giftStore.set({ userId: null, record: EMPTY_GIFTS });
  giftReadyStore.set(null);
  openingStore.set(null);
  if (userId && options.erase) await AsyncStorage.removeItem(key(userId)).catch(() => {});
}
