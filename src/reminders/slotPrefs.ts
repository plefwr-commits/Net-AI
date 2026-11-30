// The meal slots reminders follow, and their switches in Settings. Both live on
// the device (no new table), per user. The slots are remembered so reminders
// keep their times before Home's data loads; each switch is keyed by slot name
// (see slotKeys), so turning off "Lunch" holds when lunch moves by half an hour.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MealSlot } from '@core/mealSlots.ts';

import { createStore, useStore } from '@/state/store.ts';

const SLOTS_KEY = 'net-ai/reminders/slots/v1';
const OFF_KEY = 'net-ai/reminders/slots-off/v1';

/** The slots reminders follow now ([]: the 12:30pm default). */
export const reminderSlotsStore = createStore<MealSlot[]>([]);
/** Keys of the slots whose reminder is switched off. */
export const slotsOffStore = createStore<readonly string[]>([]);

export function useReminderSlots(): MealSlot[] {
  return useStore(reminderSlotsStore);
}

export function useSlotsOff(): readonly string[] {
  return useStore(slotsOffStore);
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // device prefs are best effort
  }
}

let loadedFor: string | null = null;

/** Reads this user's slots and switches into the stores (once per user). */
export async function loadSlotPrefs(userId: string | null): Promise<void> {
  if (!userId || loadedFor === userId) return;
  loadedFor = userId;
  const [slots, off] = await Promise.all([readJson<MealSlot[]>(`${SLOTS_KEY}/${userId}`), readJson<string[]>(`${OFF_KEY}/${userId}`)]);
  reminderSlotsStore.set(Array.isArray(slots) ? slots : []);
  slotsOffStore.set(Array.isArray(off) ? off : []);
}

/** The remembered slots (null: none found yet on this device). */
export async function rememberedSlots(userId: string | null): Promise<MealSlot[] | null> {
  if (!userId) return null;
  const slots = await readJson<MealSlot[]>(`${SLOTS_KEY}/${userId}`);
  return Array.isArray(slots) ? slots : null;
}

export async function rememberSlots(userId: string | null, slots: MealSlot[]): Promise<void> {
  reminderSlotsStore.set(slots);
  if (userId) await writeJson(`${SLOTS_KEY}/${userId}`, slots);
}

/** A slot's switch in Settings. Saved at once. */
export async function setSlotReminder(userId: string | null, key: string, on: boolean): Promise<void> {
  slotsOffStore.set((prev) => (on ? prev.filter((k) => k !== key) : prev.includes(key) ? prev : [...prev, key]));
  if (userId) await writeJson(`${OFF_KEY}/${userId}`, slotsOffStore.get());
}

/** Forgets the slots in memory (sign out); the next user loads their own. */
export function resetSlotPrefs(): void {
  loadedFor = null;
  reminderSlotsStore.set([]);
  slotsOffStore.set([]);
}
