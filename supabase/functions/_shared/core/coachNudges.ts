// Coach nudges (Stage 35): a meal reminder that names the next stop on the
// protein path, instead of a plain "time to log". Pure, so the phone and the
// tests plan the same thing.
//
// - No new reminders: a nudge rides on a meal reminder that was coming anyway
//   (the same times, the same "up to 2 a day", the same skip once a meal is
//   logged), so turning nudges on never means more pings.
// - Today's nudges follow today's path as it stands (what's logged, the dish
//   rerolls in Plan my day, and dishes from Plan your week), so the nudge and the
//   coach name the same dish. Each log or app open plans them again.
// - A day not started yet gets a path from the start of the day, with its
//   dishes turning by date, and no "puts you at" (nothing is logged yet).
// - Nothing here suggests eating less: a nudge only ever adds a dish.

import { type FixedStop, PATH_DAY_START, type PathSlot, type PathStop, pathSlotAt, proteinPath } from './coachMoves.ts';
import { dayNumber } from './days.ts';
import type { RecipePrefs } from './recipes.ts';
import { REMINDER_ID_PREFIX } from './reminders.ts';
import type { LocalDate } from './types.ts';

const NUDGE_TAG = '-coach-';
const PATH_SLOTS: readonly PathSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'late'];

export interface NudgeDay {
  today: LocalDate;
  /** App-day minutes now. */
  nowMinutes: number;
  /** App-day minutes of today's meals. */
  todayLogMinutes: readonly number[];
  todayProteinG: number;
  targetG: number;
  prefs: RecipePrefs;
  /** Plan my day's reroll for today, so a nudge names the dish the coach shows. */
  todayReroll: number;
  /** Plan your week's dishes for a date that aren't cooked yet. */
  fixed: (date: LocalDate) => readonly FixedStop[];
}

export interface Nudge {
  slot: PathSlot;
  stop: PathStop;
  /** Today after this dish (what's logged plus the dish); null on a day not started yet. */
  afterG: number | null;
  targetG: number;
}

/** The day's reroll before anyone taps Reroll: it turns by date, so the dishes change day to day. */
export function baseReroll(date: LocalDate): number {
  return ((dayNumber(date) % 3) + 3) % 3;
}

/** The coach's stop for a meal reminder, or null when there isn't one (target hit, no dish fits, or a window with no stop). */
export function nudgeFor(reminder: { date: LocalDate; minutes: number }, day: NudgeDay): Nudge | null {
  const slot = pathSlotAt(reminder.minutes);
  if (!slot || !(day.targetG > 0)) return null;
  const targetG = Math.round(day.targetG);
  if (reminder.date === day.today) {
    const live = {
      mealMinutes: day.todayLogMinutes,
      proteinG: day.todayProteinG,
      targetG: day.targetG,
      prefs: day.prefs,
      reroll: day.todayReroll,
      fixed: day.fixed(day.today),
    };
    // The path as it stands now (what the coach shows), else as it will stand when the reminder comes.
    const stop =
      proteinPath({ ...live, appMinutes: day.nowMinutes }).stops.find((s) => s.slot === slot) ??
      proteinPath({ ...live, appMinutes: reminder.minutes }).stops.find((s) => s.slot === slot);
    return stop ? { slot, stop, afterG: Math.round(day.todayProteinG) + stop.proteinG, targetG } : null;
  }
  if (reminder.date < day.today) return null;
  const stop = proteinPath({
    appMinutes: PATH_DAY_START,
    mealMinutes: [],
    proteinG: 0,
    targetG: day.targetG,
    prefs: day.prefs,
    reroll: baseReroll(reminder.date),
    fixed: day.fixed(reminder.date),
  }).stops.find((s) => s.slot === slot);
  return stop ? { slot, stop, afterG: null, targetG } : null;
}

/** A short fingerprint of the words, so changed words make a new id (and the old one is cancelled). */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** "net-ai-reminder-2026-12-02-750-coach-lunch-1x9k2a": the reminder's id, the stop's meal, and the words. */
export function nudgeIdFor(reminderId: string, slot: PathSlot, words: string): string {
  return `${reminderId}${NUDGE_TAG}${slot}-${fingerprint(words)}`;
}

/** The meal a tapped nudge was for, or null when it wasn't a nudge. */
export function nudgeSlotFromId(id: string): PathSlot | null {
  if (!id.startsWith(REMINDER_ID_PREFIX)) return null;
  const at = id.indexOf(NUDGE_TAG);
  if (at < 0) return null;
  const slot = id.slice(at + NUDGE_TAG.length).split('-')[0];
  return (PATH_SLOTS as readonly string[]).includes(slot) ? (slot as PathSlot) : null;
}
