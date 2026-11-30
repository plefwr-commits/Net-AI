// Stage 2's meal slots: the times a user really eats, found from their logs, so
// reminders can come then (up to 2 a day) instead of at the 12:30pm default.
//
// A slot is a 2-hour window, starting on the half hour, in which the user
// logged on at least 4 of the last 7 days. Slots rank by days with a log, then
// by number of logs, then earliest. The best slot is kept, then the next best
// whose start is 3+ hours away. Times are app-day minutes (the day starts at
// 2am), so a late snack after midnight still belongs to the evening before.

import { addDays, toAppDay } from './days.ts';
import type { MealRecord } from './meals.ts';
import type { LocalDate } from './types.ts';

export const SLOT_WINDOW_MINUTES = 120;
export const SLOT_MIN_DAYS = 4;
export const SLOT_LOOKBACK_DAYS = 7;
export const SLOT_MIN_SPACING_MINUTES = 180;
export const MAX_SLOTS = 2;
const STEP = 30;
const APP_DAY_START = 2 * 60;
const APP_DAY_END = 26 * 60;

export type SlotName = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealSlot {
  /** Window start in app-day minutes (on the half hour). */
  start: number;
  name: SlotName;
  /** Days of the last 7 with a log in the window, and how many logs. */
  days: number;
  logs: number;
}

/** Breakfast before 10:30am, lunch 10:30am to 2:59pm, dinner 5pm to 9:59pm, otherwise snack. */
export function slotName(start: number): SlotName {
  const clock = start % (24 * 60);
  if (start >= 24 * 60) return 'snack';
  if (clock < 10 * 60 + 30) return 'breakfast';
  if (clock < 15 * 60) return 'lunch';
  if (clock >= 17 * 60 && clock < 22 * 60) return 'dinner';
  return 'snack';
}

export function detectSlots(meals: readonly MealRecord[], today: LocalDate, timeZone: string): MealSlot[] {
  const from = addDays(today, -SLOT_LOOKBACK_DAYS);
  const logs = meals
    .map((m) => toAppDay(m.loggedAt, timeZone))
    .filter((at) => at.date >= from && at.date < today);

  const candidates: MealSlot[] = [];
  for (let start = APP_DAY_START; start + SLOT_WINDOW_MINUTES <= APP_DAY_END; start += STEP) {
    const inside = logs.filter((at) => at.minutes >= start && at.minutes < start + SLOT_WINDOW_MINUTES);
    const days = new Set(inside.map((at) => at.date)).size;
    if (days >= SLOT_MIN_DAYS) candidates.push({ start, name: slotName(start), days, logs: inside.length });
  }
  candidates.sort((a, b) => b.days - a.days || b.logs - a.logs || a.start - b.start);

  const chosen: MealSlot[] = [];
  for (const slot of candidates) {
    if (chosen.length === MAX_SLOTS) break;
    if (chosen.every((c) => Math.abs(c.start - slot.start) >= SLOT_MIN_SPACING_MINUTES)) chosen.push(slot);
  }
  return chosen.sort((a, b) => a.start - b.start);
}

/** A meal logged in the 2 hours before a slot's window starts, or inside it, covers that slot for the day. */
export function slotCoveredBy(slotStart: number, logMinutes: readonly number[]): boolean {
  return logMinutes.some((m) => m >= slotStart - SLOT_WINDOW_MINUTES && m < slotStart + SLOT_WINDOW_MINUTES);
}

/**
 * The key each slot's Settings switch is stored under: its name, so the choice
 * survives the slot moving by half an hour. A second slot with the same name
 * (two snacks) gets "-2".
 */
export function slotKeys(slots: readonly MealSlot[]): string[] {
  const seen = new Map<SlotName, number>();
  return slots.map((slot) => {
    const n = (seen.get(slot.name) ?? 0) + 1;
    seen.set(slot.name, n);
    return n === 1 ? slot.name : `${slot.name}-${n}`;
  });
}

/** Whether two slot lists name the same times. */
export function sameSlots(a: readonly MealSlot[], b: readonly MealSlot[]): boolean {
  return a.length === b.length && a.every((slot, i) => slot.start === b[i].start && slot.name === b[i].name);
}
