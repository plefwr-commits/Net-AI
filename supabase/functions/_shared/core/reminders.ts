// Daily reminder plan. At most one push per day, never mentioning calories.
//
// - Time = median time of the first log over the last 7 days (12:30pm until
//   there is data).
// - Every app open schedules the next 7 days. Logging a meal cancels that
//   day's reminder. Not opening for 7 days lets reminders run out on purpose.

import { addDays, dayNumber } from './days.ts';
import type { DayTotals, LocalDate } from './types.ts';

export const DEFAULT_REMINDER_MINUTES = 12 * 60 + 30;
export const REMINDER_LOOKBACK_DAYS = 7;
export const REMINDER_DAYS_AHEAD = 7;
/** Number of rotating reminder lines in the copy file. */
export const REMINDER_MESSAGE_COUNT = 3;
export const REMINDER_ID_PREFIX = 'net-ai-reminder-';

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Median first-log time over the 7 days before today. */
export function reminderMinutes(days: readonly DayTotals[], today: LocalDate): number {
  const from = addDays(today, -REMINDER_LOOKBACK_DAYS);
  const firstLogs = days
    .filter((d) => d.date >= from && d.date < today && d.firstLogMinutes !== null)
    .map((d) => d.firstLogMinutes as number);
  const m = median(firstLogs);
  return m === null ? DEFAULT_REMINDER_MINUTES : Math.round(m);
}

export function reminderIdFor(date: LocalDate): string {
  return `${REMINDER_ID_PREFIX}${date}`;
}

export function messageIndexFor(date: LocalDate): number {
  return ((dayNumber(date) % REMINDER_MESSAGE_COUNT) + REMINDER_MESSAGE_COUNT) % REMINDER_MESSAGE_COUNT;
}

export interface PlannedReminder {
  id: string;
  date: LocalDate;
  minutes: number;
  messageIndex: number;
}

export function planReminders(input: {
  enabled: boolean;
  today: LocalDate;
  nowMinutes: number;
  reminderMinutes: number;
  loggedToday: boolean;
}): PlannedReminder[] {
  if (!input.enabled) return [];
  const plan: PlannedReminder[] = [];
  for (let i = 0; i < REMINDER_DAYS_AHEAD; i++) {
    const date = addDays(input.today, i);
    if (i === 0 && (input.loggedToday || input.nowMinutes >= input.reminderMinutes)) continue;
    plan.push({ id: reminderIdFor(date), date, minutes: input.reminderMinutes, messageIndex: messageIndexFor(date) });
  }
  return plan;
}

/** The reminder to cancel when a meal is logged on `date`. */
export function reminderToCancelOnLog(date: LocalDate): string {
  return reminderIdFor(date);
}
