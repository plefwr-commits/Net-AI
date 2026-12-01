// Water glasses (Stage 11): tap to fill, on the Health hub's water card. Kept
// on this phone, per user and app day, so a new day starts empty. A glass is
// 250 ml in metric and a 237 ml cup in US units, to match the card's target.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/water/v1';
export const GLASS_ML = 250;
export const CUP_ML = 237;
/** The most glasses shown, however much the target asks for. */
export const MAX_GLASSES = 16;

export const waterStore = createStore<{ date: LocalDate | null; glasses: number }>({ date: null, glasses: 0 });

const key = (date: LocalDate) => `${KEY}/${currentUserId() ?? 'none'}/${date}`;

export function glassesFor(targetMl: number, imperial: boolean): number {
  return Math.max(4, Math.min(MAX_GLASSES, Math.round(targetMl / (imperial ? CUP_ML : GLASS_ML))));
}

export async function loadWater(date: LocalDate): Promise<void> {
  const raw = await AsyncStorage.getItem(key(date)).catch(() => null);
  const n = raw === null ? 0 : Number(raw);
  waterStore.set({ date, glasses: Number.isFinite(n) && n >= 0 ? n : 0 });
}

/** Sets today's glasses (0 up to the max), and saves them. */
export async function setGlasses(date: LocalDate, glasses: number, target: number): Promise<void> {
  const next = Math.max(0, Math.min(MAX_GLASSES, glasses));
  const before = waterStore.get().date === date ? waterStore.get().glasses : 0;
  waterStore.set({ date, glasses: next });
  if (next > before && next === target) track('water_logged', { glasses: next, reached: true });
  await AsyncStorage.setItem(key(date), String(next)).catch(() => {});
}

export function useWater(date: LocalDate): number {
  const state = useStore(waterStore);
  return state.date === date ? state.glasses : 0;
}

export function resetWaterForTests(): void {
  waterStore.set({ date: null, glasses: 0 });
}
