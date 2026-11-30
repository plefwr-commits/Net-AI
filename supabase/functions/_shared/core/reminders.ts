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

export interface PlannedReminder {
  id: string;
  date: LocalDate;
  minutes: number;
  messageIndex: number;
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
}): PlannedReminder[] {
  if (!input.enabled) return [];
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
