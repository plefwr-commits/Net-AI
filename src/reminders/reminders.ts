// Meal reminders on the phone (local notifications, never mentioning calories).
//
// Every sync makes the scheduled reminders match the plan for the next 7 days:
// it schedules what's missing and cancels what's no longer wanted, so nothing
// changes (and nothing is tracked) when the plan hasn't. Until Stage 2's meal
// slots exist there is one reminder a day at 12:30pm, skipped once a meal is
// logged that day. If the app isn't opened for 7 days, reminders run out.

import { localTimeToInstant, toAppDay } from '@core/days.ts';
import { DEFAULT_REMINDER_MINUTES, planReminders, REMINDER_ID_PREFIX, reminderIdFor } from '@core/reminders.ts';
import type { AnalyticsEvent } from '@core/events.ts';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

/** What the app needs from the notifications module (expo-notifications on the phone). */
export interface Notifier {
  permission(): Promise<NotificationPermission>;
  /** Shows the system prompt; true if allowed. */
  request(): Promise<boolean>;
  /** Identifiers of everything scheduled. */
  scheduled(): Promise<string[]>;
  schedule(id: string, at: Date, body: string): Promise<void>;
  cancel(id: string): Promise<void>;
}

export interface ReminderDeps {
  notifier: Notifier;
  now(): number;
  timeZone(): string;
  /** The Settings switch. */
  enabled(): boolean;
  /** A meal is logged on today's app day. */
  loggedToday(): boolean;
  messages: readonly string[];
  track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void;
}

/** Makes the scheduled reminders match the plan. Returns how many are scheduled. */
export async function syncReminders(deps: ReminderDeps): Promise<number> {
  const ours = (await deps.notifier.scheduled()).filter((id) => id.startsWith(REMINDER_ID_PREFIX));
  const allowed = deps.enabled() && (await deps.notifier.permission()) === 'granted';
  const now = toAppDay(deps.now(), deps.timeZone());
  const plan = allowed
    ? planReminders({
        enabled: true,
        today: now.date,
        nowMinutes: now.minutes,
        reminderMinutes: DEFAULT_REMINDER_MINUTES,
        loggedToday: deps.loggedToday(),
      })
    : [];
  const wanted = new Set(plan.map((r) => r.id));
  for (const id of ours) if (!wanted.has(id)) await deps.notifier.cancel(id);

  const have = new Set(ours);
  let added = 0;
  for (const reminder of plan) {
    if (have.has(reminder.id)) continue;
    const at = localTimeToInstant(reminder.date, reminder.minutes, deps.timeZone());
    if (at.getTime() <= deps.now()) continue;
    await deps.notifier.schedule(reminder.id, at, deps.messages[reminder.messageIndex % deps.messages.length]);
    added += 1;
  }
  if (added > 0) deps.track('reminder_scheduled', { count: added });
  return plan.length;
}

/** A meal was logged: today's reminder isn't needed. */
export async function cancelTodaysReminder(deps: Pick<ReminderDeps, 'notifier' | 'now' | 'timeZone'>): Promise<void> {
  await deps.notifier.cancel(reminderIdFor(toAppDay(deps.now(), deps.timeZone()).date));
}

/**
 * After the user's first logged meal (never during Setup): ask once for
 * permission, if reminders are on and the phone hasn't been asked.
 */
export async function askAfterFirstMeal(
  deps: Pick<ReminderDeps, 'notifier' | 'enabled'>,
  asked: { get(): Promise<boolean>; set(): Promise<void> },
): Promise<boolean> {
  if (!deps.enabled() || (await asked.get())) return false;
  await asked.set();
  if ((await deps.notifier.permission()) !== 'undetermined') return false;
  return deps.notifier.request();
}

/** The reminder a tapped notification was, if it was one of ours. */
export function reminderDateFromId(id: string): string | null {
  return id.startsWith(REMINDER_ID_PREFIX) ? id.slice(REMINDER_ID_PREFIX.length) : null;
}
