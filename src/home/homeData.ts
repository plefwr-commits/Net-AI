// Home's single request (home_snapshot) and its device cache. The cache lets
// Home open instantly, and offline; the request refreshes it.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

import { currentUserId } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { withMealExtras } from '@/meals/mealExtras.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { getOutbox, outboxReady } from '@/offline/index.ts';
import { cacheProfile, rowToProfile } from '@/profile/profile.ts';
import { createStore, useStore } from '@/state/store.ts';
import type { ServerSnapshot } from '@core/homeSnapshot.ts';
import type { UnderfueledNudge } from '@core/underfueled.ts';

import { parseSnapshot } from './parseSnapshot.ts';

export interface HomeDataState {
  server: ServerSnapshot | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  /** Bumps after every completed request (success or not). */
  loads: number;
}

export const homeDataStore = createStore<HomeDataState>({ server: null, status: 'idle', loads: 0 });

/**
 * Home's data, for every screen that isn't Home. Usually Home has loaded it
 * already. When a screen is the first one open (a link straight to it, the web
 * page refreshed), it asks for the same one request Home would have made.
 */
export function useHomeData(): HomeDataState {
  const state = useStore(homeDataStore);
  const { ready, hasProfile } = useStore(bootStore);
  useEffect(() => {
    if (!ready || !hasProfile || homeDataStore.get().status !== 'idle') return;
    void outboxReady()
      .then(() => loadCachedHome())
      .then(() => (homeDataStore.get().status === 'idle' ? refreshHome() : undefined));
  }, [ready, hasProfile]);
  return state;
}

/** True while a screen opened on its own is still waiting for the first numbers, so it can hold its shape instead of showing zeros. */
export function useWaitingForHome(): boolean {
  const { server, status } = useStore(homeDataStore);
  const { ready, hasProfile } = useStore(bootStore);
  return ready && hasProfile && server === null && (status === 'idle' || status === 'loading');
}

/**
 * The under-fueled nudge Home last showed. Once shown it is marked seen, so the
 * rules stop returning it; this keeps it up (while the day is still
 * under-fueled) when Home re-renders or the user comes back from another screen.
 */
export const shownNudgeStore = createStore<UnderfueledNudge | null>(null);

const CACHE_KEY = 'net-ai/home-snapshot/v1';
const cacheKey = (userId: string) => `${CACHE_KEY}/${userId}`;

export async function loadCachedHome(): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  try {
    const raw = await AsyncStorage.getItem(cacheKey(userId));
    if (!raw) return;
    const server = JSON.parse(raw) as ServerSnapshot;
    homeDataStore.set((prev) => (prev.server ? prev : { ...prev, server }));
  } catch {
    // ignore a bad cache
  }
}

let inFlight: Promise<void> | null = null;

/** The one request Home makes. */
export function refreshHome(): Promise<void> {
  if (!inFlight) {
    inFlight = fetchHome().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

async function fetchHome(): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  const outbox = getOutbox();
  const marker = outbox?.fetchStarted() ?? Date.now();
  homeDataStore.set((prev) => ({ ...prev, status: 'loading' }));
  try {
    const { data, error } = await getSupabase().rpc('home_snapshot', { p_tz: deviceTimeZone() });
    if (error) throw new Error(error.message);
    const parsed = parseSnapshot(data as Record<string, unknown>);
    parsed.server.recentMeals = await withMealExtras(userId, parsed.server.recentMeals);
    homeDataStore.set((prev) => ({ server: parsed.server, status: 'ready', loads: prev.loads + 1 }));
    outbox?.fetchSucceeded(marker);
    if (parsed.profileRow) await cacheProfile(rowToProfile(parsed.profileRow));
    try {
      await AsyncStorage.setItem(cacheKey(userId), JSON.stringify(parsed.server));
    } catch {
      // the cache is optional
    }
  } catch {
    homeDataStore.set((prev) => ({ ...prev, status: 'error', loads: prev.loads + 1 }));
  }
}

/** Forgets Home's data for a user who signed out or deleted their account. */
export async function clearCachedHome(userId: string | null): Promise<void> {
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  shownNudgeStore.set(null);
  if (!userId) return;
  try {
    await AsyncStorage.removeItem(cacheKey(userId));
  } catch {
    // ignore
  }
}
