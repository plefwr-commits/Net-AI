// Stage 54: the first week. A new account starts with the basics (logging,
// the protein ring, the streak, levels) and one new thing opens each day for a
// week, so every day has a reason to come back:
//
//   day 1  logging and the protein ring (a first win on day one)
//   day 2  Quests and this week's challenge
//   day 3  Ask Coach
//   day 4  Craving Flip, Power Up and the health score
//   day 5  Cook this and the plant garden
//   day 6  Food and feel, crews and the muscle streak
//   day 7  Seasons and Week Wrapped, and the first week is done
//
// Nothing that looks after someone waits: the morning check-in, recovery days,
// the gentle safety net, numbers-off mode, the GLP-1 and cycle companions and
// the hunger check are there from day 1. Someone who can't wait opens the next
// thing early (one a day), or opens everything at once.
//
// Kept on the phone only. No record (anyone who set up before this, or who
// signed in on a new phone) means everything is open, and so does a first week
// that ended more than a few days ago.

import { daysBetween, isValidLocalDate } from './days.ts';
import type { LocalDate } from './types.ts';

export const UNLOCKS = [
  { key: 'quests', day: 2 },
  { key: 'coach', day: 3 },
  { key: 'power', day: 4 },
  { key: 'cook', day: 5 },
  { key: 'feel', day: 6 },
  { key: 'wrapped', day: 7 },
] as const;

export type UnlockKey = (typeof UNLOCKS)[number]['key'];
export const UNLOCK_KEYS: readonly UnlockKey[] = UNLOCKS.map((u) => u.key);

export const FIRST_WEEK_DAYS = 7;
/** Past this day a first week nobody came back for just ends: everything open, nothing to celebrate. */
export const FIRST_WEEK_ENDS_AFTER = 10;

export interface FirstWeekRecord {
  /** The app day setup finished (day 1). */
  start: LocalDate;
  /** Opened before their day ("Can't wait? Open it now"). */
  early: UnlockKey[];
  /** The app day of the last early open (one a day). */
  earlyOn: LocalDate | null;
  /** Unlocks already celebrated. */
  seen: UnlockKey[];
  /** The week-done celebration was shown. */
  graduated: boolean;
  /** "Open everything now": the first week ended early. */
  skipped: boolean;
}

export function isUnlockKey(value: unknown): value is UnlockKey {
  return typeof value === 'string' && (UNLOCK_KEYS as readonly string[]).includes(value);
}

export function unlockDay(key: UnlockKey): number {
  return UNLOCKS.find((u) => u.key === key)?.day ?? 1;
}

export function newFirstWeek(start: LocalDate): FirstWeekRecord {
  return { start, early: [], earlyOn: null, seen: [], graduated: false, skipped: false };
}

const keys = (value: unknown): UnlockKey[] => (Array.isArray(value) ? UNLOCK_KEYS.filter((k) => value.includes(k)) : []);

/** A stored record, checked; null when it isn't one. */
export function cleanFirstWeek(raw: unknown): FirstWeekRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.start !== 'string' || !isValidLocalDate(r.start)) return null;
  return {
    start: r.start,
    early: keys(r.early),
    earlyOn: typeof r.earlyOn === 'string' && isValidLocalDate(r.earlyOn) ? r.earlyOn : null,
    seen: keys(r.seen),
    graduated: r.graduated === true,
    skipped: r.skipped === true,
  };
}

export interface FirstWeekView {
  /** Day 1 to FIRST_WEEK_ENDS_AFTER of the first week; null when there's no first week going (everything open). */
  day: number | null;
  /** What's open now. */
  open: ReadonlySet<UnlockKey>;
  /** What opens on this day of the week (null on day 1 and past day 7). */
  today: UnlockKey | null;
  /** Opened on their own day and not celebrated yet, in schedule order. */
  fresh: UnlockKey[];
  /** The next thing to open, and its day. */
  next: { key: UnlockKey; day: number } | null;
  /** "Can't wait? Open it now" is there (one early open a day). */
  canOpenEarly: boolean;
  /** Something was opened early today. */
  openedEarlyToday: boolean;
  /** Day 7 (or later) and the week-done celebration hasn't played. */
  graduate: boolean;
  /** Home shows the first-week card (days 1 to 7). */
  card: boolean;
}

const ALL_OPEN: FirstWeekView = {
  day: null,
  open: new Set(UNLOCK_KEYS),
  today: null,
  fresh: [],
  next: null,
  canOpenEarly: false,
  openedEarlyToday: false,
  graduate: false,
  card: false,
};

/** The day of the first week `today` is (1 on the day setup finished; never below 1, even after a time-zone change). */
export function firstWeekDay(record: FirstWeekRecord, today: LocalDate): number {
  return Math.max(1, daysBetween(record.start, today) + 1);
}

export function firstWeekNow(record: FirstWeekRecord | null, today: LocalDate): FirstWeekView {
  if (!record || record.skipped) return ALL_OPEN;
  const day = firstWeekDay(record, today);
  if (day > FIRST_WEEK_ENDS_AFTER) return ALL_OPEN;
  const open = new Set(UNLOCKS.filter((u) => day >= u.day || record.early.includes(u.key)).map((u) => u.key));
  const fresh = UNLOCKS.filter((u) => day >= u.day && !record.seen.includes(u.key) && !record.early.includes(u.key)).map((u) => u.key);
  const nextUnlock = UNLOCKS.find((u) => !open.has(u.key));
  const next = nextUnlock ? { key: nextUnlock.key, day: nextUnlock.day } : null;
  return {
    day,
    open,
    today: UNLOCKS.find((u) => u.day === day)?.key ?? null,
    fresh,
    next,
    canOpenEarly: next !== null && record.earlyOn !== today,
    openedEarlyToday: record.earlyOn === today,
    graduate: day >= FIRST_WEEK_DAYS && !record.graduated,
    card: day <= FIRST_WEEK_DAYS,
  };
}

/** Opens the next thing a day early. Unchanged when there's nothing to open or one was opened early today. */
export function openEarly(record: FirstWeekRecord, today: LocalDate): { record: FirstWeekRecord; opened: UnlockKey | null } {
  const view = firstWeekNow(record, today);
  if (!view.canOpenEarly || !view.next) return { record, opened: null };
  const key = view.next.key;
  return {
    record: { ...record, early: [...record.early, key], earlyOn: today, seen: record.seen.includes(key) ? record.seen : [...record.seen, key] },
    opened: key,
  };
}

/** The celebration was shown: what was fresh is seen, and the week is done once day 7 has been celebrated. */
export function markCelebrated(record: FirstWeekRecord, today: LocalDate): FirstWeekRecord {
  const view = firstWeekNow(record, today);
  return {
    ...record,
    seen: UNLOCK_KEYS.filter((k) => record.seen.includes(k) || view.fresh.includes(k)),
    graduated: record.graduated || view.graduate,
  };
}

/** "Open everything now". */
export function skipFirstWeek(record: FirstWeekRecord): FirstWeekRecord {
  return { ...record, skipped: true };
}

/** A meal reminder that says what opens that day carries this in its id. */
export const FIRST_WEEK_REMINDER_TAG = '-new-';

export function firstWeekReminderId(reminderId: string, key: UnlockKey): string {
  return `${reminderId}${FIRST_WEEK_REMINDER_TAG}${key}`;
}

export function isFirstWeekReminderId(id: string): boolean {
  return id.includes(FIRST_WEEK_REMINDER_TAG);
}

/** What opens on `date`, for the morning reminder that day (not already opened early, not skipped). */
export function unlockOn(record: FirstWeekRecord | null, date: LocalDate): UnlockKey | null {
  if (!record || record.skipped) return null;
  const day = firstWeekDay(record, date);
  const unlock = UNLOCKS.find((u) => u.day === day);
  return unlock && !record.early.includes(unlock.key) ? unlock.key : null;
}
