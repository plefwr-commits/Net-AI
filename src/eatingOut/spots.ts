// Eating out (Stage 36): "Your spots", the places you've ordered at and what
// you had, kept on this phone per user so the same order is one tap next time.
// Newest first, six at most. Never sent anywhere.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { type CuisineKey, CUISINES, placeKey } from '@core/eatingOut.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/eating-out/spots/v1';
export const SPOTS_MAX = 6;

export interface SpotLine {
  name: string;
  portion: string;
  calories: number;
  proteinG: number;
}

export interface Spot {
  key: string;
  place: string;
  cuisine: CuisineKey | null;
  lines: SpotLine[];
  at: number;
}

export const spotsStore = createStore<{ userId: string | null; spots: Spot[] }>({ userId: null, spots: [] });

export function useSpots(): Spot[] {
  const state = useStore(spotsStore);
  return state.userId === currentUserId() ? state.spots : [];
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

function parseLine(v: unknown): SpotLine | null {
  if (!v || typeof v !== 'object') return null;
  const l = v as Record<string, unknown>;
  const calories = num(l.calories);
  const proteinG = num(l.proteinG);
  if (typeof l.name !== 'string' || !l.name || typeof l.portion !== 'string' || calories === null || proteinG === null) return null;
  return { name: l.name.slice(0, 120), portion: l.portion.slice(0, 60), calories, proteinG };
}

/** Saved spots, read defensively: anything broken is dropped. */
export function parseSpots(value: unknown): Spot[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((v): Spot[] => {
      if (!v || typeof v !== 'object') return [];
      const s = v as Record<string, unknown>;
      const lines = Array.isArray(s.lines) ? s.lines.map(parseLine).filter((l): l is SpotLine => l !== null) : [];
      const at = num(s.at);
      if (typeof s.place !== 'string' || !s.place || lines.length === 0 || at === null) return [];
      const cuisine = (CUISINES as readonly unknown[]).includes(s.cuisine) ? (s.cuisine as CuisineKey) : null;
      return [{ key: placeKey(s.place), place: s.place.slice(0, 60), cuisine, lines, at }];
    })
    .slice(0, SPOTS_MAX);
}

export async function loadSpots(): Promise<void> {
  const userId = currentUserId();
  if (!userId || spotsStore.get().userId === userId) return;
  const raw = await AsyncStorage.getItem(`${KEY}/${userId}`).catch(() => null);
  let spots: Spot[] = [];
  try {
    spots = raw ? parseSpots(JSON.parse(raw)) : [];
  } catch {
    // a broken list starts over
  }
  spotsStore.set({ userId, spots });
}

/** Remembers what was ordered where, moving the place to the front. */
export async function saveSpot(place: string, cuisine: CuisineKey | null, lines: readonly SpotLine[], at: number = Date.now()): Promise<void> {
  const userId = currentUserId();
  if (!userId || lines.length === 0) return;
  await loadSpots();
  const key = placeKey(place);
  const spot: Spot = { key, place, cuisine, lines: lines.map((l) => ({ ...l })), at };
  const spots = [spot, ...spotsStore.get().spots.filter((s) => s.key !== key)].slice(0, SPOTS_MAX);
  spotsStore.set({ userId, spots });
  await AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify(spots)).catch(() => {});
}

/** Forgets the spots in memory (sign out), and on the phone when the account is deleted. */
export async function clearSpots(userId: string | null, options: { erase: boolean }): Promise<void> {
  spotsStore.set({ userId: null, spots: [] });
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
