// Meal reminders on the phone (local notifications, never mentioning calories).
//
// Every sync makes the scheduled reminders match the plan for the next 7 days:
// it schedules what's missing and cancels what's no longer wanted, so nothing
// changes (and nothing is tracked) when the plan hasn't. Reminders come at the
// start of the user's meal slots (up to 2 a day), each skipped once a meal is
// logged near it; until slots are found, one a day at 12:30pm. If the app isn't
// opened for 7 days, reminders run out. Stage 8 adds the evening streak saver
// (core/reminders.ts says when). Stage 35: a meal reminder can carry the coach's
// next stop instead of a plain line (core/coachNudges.ts), never adding one.
// Stage 55: after the 7 days, two come-back notes (9 and 20 days after the
// open), which every open moves out again (core/comeback.ts).

import { VISIT_REMINDER_MINUTES, visitReminderId } from '@core/careReport.ts';
import { isComebackNoteId, planComebackNotes } from '@core/comeback.ts';
import { isMonthNoteId, monthNoteId, NOTE_MINUTES } from '@core/cycle.ts';
import { addDays, localTimeToInstant, toAppDay } from '@core/days.ts';
import type { AnalyticsEvent } from '@core/events.ts';
import { type MealSlot, sameSlots, slotKeys } from '@core/mealSlots.ts';
import { isTestNoteId, testNoteId } from '@core/weekTest.ts';
import { isStreakSaverId, type PlannedReminder, planReminders, REMINDER_ID_PREFIX, type StreakForReminders } from '@core/reminders.ts';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

/** What the app needs from the notifications module (expo-notifications on the phone). */
export interface Notifier {
  permission(): Promise<NotificationPermission>;
  /** Shows the system prompt; true if allowed. */
  request(): Promise<boolean>;
  /** Identifiers of everything scheduled. */
  scheduled(): Promise<string[]>;
  schedule(id: string, at: Date, body: string, title?: string): Promise<void>;
  cancel(id: string): Promise<void>;
}

export interface ReminderDeps {
  notifier: Notifier;
  now(): number;
  timeZone(): string;
  /** The Settings switch. */
  enabled(): boolean;
  /** App-day minutes of the meals logged today. */
  todayLogMinutes(): number[];
  /** The meal slots found in the user's logs; null while their logs aren't loaded. */
  detectedSlots(): MealSlot[] | null;
  /** The slots found last time, kept on the device (null: never looked). */
  slotMemory: { get(): Promise<MealSlot[] | null>; set(slots: MealSlot[]): Promise<void> };
  /** A slot's own Settings switch, by its key (see slotKeys). */
  slotEnabled(key: string): boolean;
  messages: readonly string[];
  /** The live streak; null while the user's logs aren't loaded. */
  streak(): StreakForReminders | null;
  /** The streak saver's lines, rotated by day. */
  streakMessages: readonly ((streakDays: number) => string)[];
  /** Stage 35: the coach's words for a meal reminder, with their own id; null keeps the plain line. */
  nudge?(reminder: PlannedReminder): { id: string; title: string; body: string } | null;
  /** Stage 54: in the first week, the day's first meal reminder says what to try or what arrives (ahead of the coach's words). */
  firstWeek?(reminder: PlannedReminder): { id: string; title: string; body: string } | null;
  /** Stage 51: the next visit (today or later), for a reminder at 7pm the evening before. */
  visit?(): { date: string; title: string; body: string; page?: boolean } | null;
  /**
   * Stage 55: the come-back notes' words (first, then second), and whether
   * there's anything to come back to; null while the notes are off or the
   * logs aren't loaded (notes already set stay then).
   */
  comeback?(): { hasLogged: boolean; words: readonly { title: string; body: string }[] } | null;
  /** Better help 1: the quiet note before a likely period. Only when asked for, whether meal reminders are on or not, and never counted. */
  monthNote?(): { date: string; title: string; body: string } | null;
  /** "Test this for 7 days": one quiet note a day while it goes. Only when asked for, whether meal reminders are on or not, and never counted. */
  testNotes?(): { date: string; minutes: number; title: string; body: string }[];
  track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>): void;
}

export interface SyncResult {
  /** Reminders in the plan for the next 7 days. */
  scheduled: number;
  /** The meal slots they follow ([]: the 12:30pm default). */
  slots: MealSlot[];
  /** Stage 35: the next coach nudge, for Settings to show. */
  nextNudge: { at: Date; title: string; body: string } | null;
}

/**
 * The slots to follow: the ones found in the logs, or the remembered ones while
 * the logs aren't loaded (so a cold start doesn't flip back to 12:30pm). A
 * change is remembered, and a newly found set is tracked once.
 */
async function currentSlots(deps: ReminderDeps): Promise<MealSlot[]> {
  const remembered = await deps.slotMemory.get();
  const detected = deps.detectedSlots();
  if (detected === null) return remembered ?? [];
  if (!remembered || !sameSlots(remembered, detected)) {
    await deps.slotMemory.set(detected);
    if (detected.length > 0) {
      deps.track('reminder_slot_detected', {
        count: detected.length,
        slots: detected.map((s) => s.name).join(','),
        starts: detected.map((s) => s.start).join(','),
      });
    }
  }
  return detected;
}

/**
 * Stage 53: cancels every reminder this app scheduled, so the next sync
 * schedules them again in a new language (a sync keeps the ones it already
 * has, words and all).
 */
export async function clearReminders(notifier: Notifier): Promise<number> {
  const ours = (await notifier.scheduled()).filter((id) => id.startsWith(REMINDER_ID_PREFIX));
  for (const id of ours) await notifier.cancel(id);
  return ours.length;
}

/** Makes the scheduled reminders match the plan. */
export async function syncReminders(deps: ReminderDeps): Promise<SyncResult> {
  const slots = await currentSlots(deps);
  const ours = (await deps.notifier.scheduled()).filter((id) => id.startsWith(REMINDER_ID_PREFIX));
  const allowed = deps.enabled() && (await deps.notifier.permission()) === 'granted';
  const now = toAppDay(deps.now(), deps.timeZone());
  const keys = slotKeys(slots);
  const streak = deps.streak();
  const plan = allowed
    ? planReminders({
        enabled: true,
        today: now.date,
        nowMinutes: now.minutes,
        slotStarts: slots.length === 0 ? null : slots.filter((_, i) => deps.slotEnabled(keys[i])).map((s) => s.start),
        todayLogMinutes: deps.todayLogMinutes(),
        streak,
      })
    : [];
  // Each reminder with its words: the day's part of the first week, else the coach's next stop on a meal reminder when there is one.
  const ready = plan.map((reminder) => {
    const meal = reminder.streakDays === undefined;
    const tour = meal ? (deps.firstWeek?.(reminder) ?? null) : null;
    const nudge = meal && !tour ? (deps.nudge?.(reminder) ?? null) : null;
    const words = tour ?? nudge;
    const body = words
      ? words.body
      : reminder.streakDays === undefined
        ? deps.messages[reminder.messageIndex % deps.messages.length]
        : deps.streakMessages[reminder.messageIndex % deps.streakMessages.length](reminder.streakDays);
    return { reminder, id: words?.id ?? reminder.id, title: words?.title, body, coach: nudge !== null };
  });
  // Stage 51: the evening before a visit, the report (or Better help 4's page) is one tap away.
  const visit = allowed ? (deps.visit?.() ?? null) : null;
  if (visit) {
    const eve = addDays(visit.date, -1);
    const id = visitReminderId(eve, visit.page);
    ready.push({ reminder: { id, date: eve, minutes: VISIT_REMINDER_MINUTES, messageIndex: 0 }, id, title: visit.title, body: visit.body, coach: false });
  }
  // Stage 55: two come-back notes, after the meal reminders run out.
  const back = allowed ? (deps.comeback?.() ?? null) : null;
  if (back) {
    const firstSlot = slots.find((_, i) => deps.slotEnabled(keys[i]));
    for (const note of planComebackNotes({ today: now.date, slotStart: firstSlot?.start ?? null, hasLogged: back.hasLogged })) {
      const words = back.words[note.n - 1];
      if (words) ready.push({ reminder: { id: note.id, date: note.date, minutes: note.minutes, messageIndex: 0 }, id: note.id, title: words.title, body: words.body, coach: false });
    }
  }
  const quiet = deps.monthNote?.() ?? null;
  const daily = deps.testNotes?.() ?? [];
  if ((quiet || daily.length > 0) && (allowed || (await deps.notifier.permission()) === 'granted')) {
    if (quiet) {
      const id = monthNoteId(quiet.date);
      ready.push({ reminder: { id, date: quiet.date, minutes: NOTE_MINUTES, messageIndex: 0 }, id, title: quiet.title, body: quiet.body, coach: false });
    }
    for (const { date, minutes, title, body } of daily) {
      const id = testNoteId(date);
      ready.push({ reminder: { id, date, minutes, messageIndex: 0 }, id, title, body, coach: false });
    }
  }
  const wanted = new Set(ready.map((r) => r.id));
  // While the streak isn't known (a cold start before the logs load), a saver already set stays, and so do come-back notes until new ones are planned.
  const keep = (id: string) => wanted.has(id) || (allowed && streak === null && (isStreakSaverId(id) || (back === null && isComebackNoteId(id))));
  for (const id of ours) if (!keep(id)) await deps.notifier.cancel(id);

  const have = new Set(ours);
  let added = 0;
  let nudges = 0;
  let saverDays: number | null = null;
  for (const { reminder, id, title, body, coach } of ready) {
    if (have.has(id)) continue;
    const at = localTimeToInstant(reminder.date, reminder.minutes, deps.timeZone());
    if (at.getTime() <= deps.now()) continue;
    if (title === undefined) await deps.notifier.schedule(id, at, body);
    else await deps.notifier.schedule(id, at, body, title);
    if (isMonthNoteId(id) || isTestNoteId(id)) continue;
    added += 1;
    if (coach) nudges += 1;
    if (reminder.streakDays !== undefined) saverDays = reminder.streakDays;
  }
  if (added > 0) deps.track('reminder_scheduled', saverDays === null ? { count: added } : { count: added, streakDays: saverDays });
  if (nudges > 0) deps.track('coach_nudge_scheduled', { count: nudges });
  const next = ready
    .map((r) => ({ ...r, at: localTimeToInstant(r.reminder.date, r.reminder.minutes, deps.timeZone()) }))
    .find((r) => r.coach && r.at.getTime() > deps.now());
  return { scheduled: plan.length, slots, nextNudge: next?.title === undefined ? null : { at: next.at, title: next.title, body: next.body } };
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

/** The app day of a tapped reminder, if it was one of ours ("...2026-12-02", "...2026-12-02-750" or "...2026-12-02-streak-6"). */
export function reminderDateFromId(id: string): string | null {
  return id.startsWith(REMINDER_ID_PREFIX) ? id.slice(REMINDER_ID_PREFIX.length, REMINDER_ID_PREFIX.length + 10) : null;
}
