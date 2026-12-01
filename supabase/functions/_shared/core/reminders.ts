// Daily reminder plan, never mentioning calories. Up to 2 a day, at the start
// of the user's meal slots (mealSlots.ts); until there are slots, one a day at
// 12:30pm.
//
// - Every app open schedules the next 7 days. Not opening for 7 days lets
//   reminders run out on purpose.
// - A slot's reminder is skipped for the day once a meal is logged in the 2
//   hours before its window or inside it. The 12:30pm default keeps the Stage 1
//   rule: any meal logged that day before it skips it.

import { addDays, dayNumber } from './days.ts';
import { slotCoveredBy } from './mealSlots.ts';
import type { LocalDate } from './types.ts';

export const DEFAULT_REMINDER_MINUTES = 12 * 60 + 30;
export const REMINDER_DAYS_AHEAD = 7;
/** Number of rotating reminder lines in the copy file. */
export const REMINDER_MESSAGE_COUNT = 3;
export const REMINDER_ID_PREFIX = 'net-ai-reminder-';

/** The default's id is the date; a slot's adds its start ("...2026-12-02-750"). */
export function reminderIdFor(date: LocalDate, slotStart?: number): string {
  return slotStart === undefined ? `${REMINDER_ID_PREFIX}${date}` : `${REMINDER_ID_PREFIX}${date}-${slotStart}`;
}

export function messageIndexFor(date: LocalDate): number {
  return ((dayNumber(date) % REMINDER_MESSAGE_COUNT) + REMINDER_MESSAGE_COUNT) % REMINDER_MESSAGE_COUNT;
}

export const STREAK_SAVER_MINUTES = 20 * 60;
export const STREAK_SAVER_MIN_DAYS = 2;
/** Meal reminders this close before the saver (or after it) step aside on its day. */
export const STREAK_SAVER_QUIET_MINUTES = 2 * 60;
/** Number of streak saver lines in the copy file. */
export const STREAK_SAVER_MESSAGE_COUNT = 2;
const STREAK_SAVER_TAG = '-streak-';

/** The day count is in the id, so a changed streak reschedules it ("...2026-12-02-streak-6"). */
export function streakSaverIdFor(date: LocalDate, streakDays: number): string {
  return `${REMINDER_ID_PREFIX}${date}${STREAK_SAVER_TAG}${streakDays}`;
}

export function isStreakSaverId(id: string): boolean {
  return id.startsWith(REMINDER_ID_PREFIX) && id.includes(STREAK_SAVER_TAG);
}

export interface PlannedReminder {
  id: string;
  date: LocalDate;
  minutes: number;
  messageIndex: number;
  /** Set on the streak saver: the streak it talks about. */
  streakDays?: number;
}

export interface StreakForReminders {
  /** The live streak (counts today only once today has a meal). */
  days: number;
  loggedToday: boolean;
}

/** The one streak saver to schedule, if any. */
export function planStreakSaver(input: { today: LocalDate; nowMinutes: number; streak: StreakForReminders }): PlannedReminder | null {
  const { days, loggedToday } = input.streak;
  if (days < STREAK_SAVER_MIN_DAYS) return null;
  let date: LocalDate;
  if (loggedToday) date = addDays(input.today, 1);
  else if (input.nowMinutes < STREAK_SAVER_MINUTES) date = input.today;
  else return null;
  const messageIndex = ((dayNumber(date) % STREAK_SAVER_MESSAGE_COUNT) + STREAK_SAVER_MESSAGE_COUNT) % STREAK_SAVER_MESSAGE_COUNT;
  return { id: streakSaverIdFor(date, days), date, minutes: STREAK_SAVER_MINUTES, messageIndex, streakDays: days };
}

export function planReminders(input: {
  enabled: boolean;
  today: LocalDate;
  /** App-day minutes now. */
  nowMinutes: number;
  /**
   * Starts of the meal slots whose reminder is on (app-day minutes). Null when
   * no slots are found yet: then the 12:30pm default. Empty: every slot is off.
   */
  slotStarts: readonly number[] | null;
  /** App-day minutes of today's logged meals. */
  todayLogMinutes: readonly number[];
  /** The streak, for the evening saver; null while it isn't known (no saver). */
  streak?: StreakForReminders | null;
}): PlannedReminder[] {
  if (!input.enabled) return [];
  const meals = planMealReminders(input);
  const saver = input.streak ? planStreakSaver({ today: input.today, nowMinutes: input.nowMinutes, streak: input.streak }) : null;
  if (!saver) return meals;
  const quietFrom = saver.minutes - STREAK_SAVER_QUIET_MINUTES;
  const onSaverDay = meals.filter((r) => r.date === saver.date && r.minutes < quietFrom).slice(0, 1);
  return [...meals.filter((r) => r.date !== saver.date), ...onSaverDay, saver].sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
}

function planMealReminders(input: Parameters<typeof planReminders>[0]): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const slotStarts = input.slotStarts;
  for (let i = 0; i < REMINDER_DAYS_AHEAD; i++) {
    const date = addDays(input.today, i);
    const isToday = i === 0;
    if (slotStarts === null) {
      if (isToday && (input.todayLogMinutes.length > 0 || input.nowMinutes >= DEFAULT_REMINDER_MINUTES)) continue;
      plan.push({ id: reminderIdFor(date), date, minutes: DEFAULT_REMINDER_MINUTES, messageIndex: messageIndexFor(date) });
      continue;
    }
    slotStarts.forEach((start, slot) => {
      if (isToday && (input.nowMinutes >= start || slotCoveredBy(start, input.todayLogMinutes))) return;
      plan.push({ id: reminderIdFor(date, start), date, minutes: start, messageIndex: (messageIndexFor(date) + slot) % REMINDER_MESSAGE_COUNT });
    });
  }
  return plan;
}
