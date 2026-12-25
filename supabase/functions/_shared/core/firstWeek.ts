// The first week (Stage 54, made open in "First week opens on day 1"). Nothing
// that helps someone ever waits: Coach, recipes, Craving Flip, movement, plants
// and the feel lab are all there from the first day. The week is a tour instead:
// each day points at one thing worth trying, and only the games come later, once
// the habit has started:
//
//   day 1  the first meal
//   day 2  Dinner is handled (Cook this for people without that page)
//   day 3  Ask Coach
//   day 4  the first game arrives: Quests, this week's challenge, the muscle streak
//   day 5  Craving Flip
//   day 6  Why do I feel like this? (Food and feel for people without that page)
//   day 7  Seasons, crews and Week Wrapped arrive, and the first week is done
//
// Someone who can't wait opens a game early, and someone who knows their way
// around hides the tour, which opens both.
//
// Kept on the phone only. No record (anyone who set up before this, or who
// signed in on a new phone) means everything is open, and so does a first week
// that ended more than a few days ago.

import { addDays, daysBetween, isValidLocalDate } from './days.ts';
import type { LocalDate } from './types.ts';

/** The games: the only things that come later. */
export const UNLOCKS = [
  { key: 'quests', day: 4 },
  { key: 'wrapped', day: 7 },
] as const;

export type UnlockKey = (typeof UNLOCKS)[number]['key'];
export const UNLOCK_KEYS: readonly UnlockKey[] = UNLOCKS.map((u) => u.key);

/** The helpful things the tour points at. All of them are open from day 1. */
export const TIP_KEYS = ['dinner', 'cook', 'coach', 'power', 'why', 'feel'] as const;
export type TipKey = (typeof TIP_KEYS)[number];

export type GuideKey = 'start' | TipKey | UnlockKey;

const TOUR: readonly GuideKey[] = ['start', 'dinner', 'coach', 'quests', 'power', 'why', 'wrapped'];
/** For the people without "What should I eat?" and "Why do I feel like this?" (a man's Today, unless he turned them on). */
const TOUR_WITHOUT: readonly GuideKey[] = ['start', 'cook', 'coach', 'quests', 'power', 'feel', 'wrapped'];

/** What each day of the first week is about, day 1 first. `eat`: they have "What should I eat?". */
export function tour(eat: boolean): readonly GuideKey[] {
  return eat ? TOUR : TOUR_WITHOUT;
}

export const FIRST_WEEK_DAYS = 7;
/** Past this day a first week nobody came back for just ends: everything open, nothing to celebrate. */
export const FIRST_WEEK_ENDS_AFTER = 10;

export interface FirstWeekRecord {
  /** The app day setup finished (day 1). */
  start: LocalDate;
  /** Games opened before their day ("Can't wait? Open it now"). */
  early: UnlockKey[];
  /** Games already celebrated. */
  seen: UnlockKey[];
  /** What they've tried, from the tour or on their own. */
  tried: TipKey[];
  /** The week-done celebration was shown. */
  graduated: boolean;
  /** "I know my way around": the first week ended early. */
  skipped: boolean;
}

export function isUnlockKey(value: unknown): value is UnlockKey {
  return typeof value === 'string' && (UNLOCK_KEYS as readonly string[]).includes(value);
}

export function isTipKey(value: unknown): value is TipKey {
  return typeof value === 'string' && (TIP_KEYS as readonly string[]).includes(value);
}

export function unlockDay(key: UnlockKey): number {
  return UNLOCKS.find((u) => u.key === key)?.day ?? 1;
}

export function newFirstWeek(start: LocalDate): FirstWeekRecord {
  return { start, early: [], seen: [], tried: [], graduated: false, skipped: false };
}

const known = <Key extends string>(all: readonly Key[], value: unknown): Key[] => (Array.isArray(value) ? all.filter((k) => value.includes(k)) : []);

/** A stored record, checked; null when it isn't one. One from before the week was open keeps the games it had. */
export function cleanFirstWeek(raw: unknown): FirstWeekRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.start !== 'string' || !isValidLocalDate(r.start)) return null;
  return {
    start: r.start,
    early: known(UNLOCK_KEYS, r.early),
    seen: known(UNLOCK_KEYS, r.seen),
    tried: known(TIP_KEYS, r.tried),
    graduated: r.graduated === true,
    skipped: r.skipped === true,
  };
}

export interface FirstWeekView {
  /** Day 1 to FIRST_WEEK_ENDS_AFTER of the first week; null when there's no first week going (everything open). */
  day: number | null;
  /** The games open now. */
  open: ReadonlySet<UnlockKey>;
  /** What they've tried so far. */
  tried: ReadonlySet<TipKey>;
  /** Games that arrived on their own day and aren't celebrated yet, in order. */
  fresh: UnlockKey[];
  /** The next game to arrive, and its day. */
  next: { key: UnlockKey; day: number } | null;
  /** Day 7 (or later) and the week-done celebration hasn't played. */
  graduate: boolean;
  /** Home shows the first-week card (days 1 to 7). */
  card: boolean;
}

const ALL_OPEN: FirstWeekView = {
  day: null,
  open: new Set(UNLOCK_KEYS),
  tried: new Set(),
  fresh: [],
  next: null,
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
  // Once a game has been seen it never goes away again.
  const open = new Set(UNLOCKS.filter((u) => day >= u.day || record.early.includes(u.key) || record.seen.includes(u.key)).map((u) => u.key));
  const next = UNLOCKS.find((u) => !open.has(u.key));
  return {
    day,
    open,
    tried: new Set(record.tried),
    fresh: UNLOCK_KEYS.filter((k) => day >= unlockDay(k) && !record.seen.includes(k) && !record.early.includes(k)),
    next: next ? { key: next.key, day: next.day } : null,
    graduate: day >= FIRST_WEEK_DAYS && !record.graduated,
    card: day <= FIRST_WEEK_DAYS,
  };
}

/**
 * How the first seven days went, seen from `day`: how many had a meal logged,
 * and whether they all did. Today isn't over, so a day that's still empty
 * doesn't count against it.
 */
export function firstDaysLogged(day: number, today: LocalDate, logged: readonly LocalDate[]): { count: number; every: boolean } {
  const days = Array.from({ length: Math.min(day, FIRST_WEEK_DAYS) }, (_, i) => addDays(today, i + 1 - day));
  return { count: days.filter((d) => logged.includes(d)).length, every: days.every((d) => d === today || logged.includes(d)) };
}

/** Opens the next game before its day. Unchanged when both are open. */
export function openEarly(record: FirstWeekRecord, today: LocalDate): { record: FirstWeekRecord; opened: UnlockKey | null } {
  const key = firstWeekNow(record, today).next?.key ?? null;
  if (!key) return { record, opened: null };
  return { record: { ...record, early: [...record.early, key], seen: UNLOCK_KEYS.filter((k) => k === key || record.seen.includes(k)) }, opened: key };
}

/** They opened something the tour points at. The same record when there's nothing to note. */
export function markTried(record: FirstWeekRecord, key: TipKey, today: LocalDate): FirstWeekRecord {
  if (!firstWeekNow(record, today).card || record.tried.includes(key)) return record;
  return { ...record, tried: TIP_KEYS.filter((k) => k === key || record.tried.includes(k)) };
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

/** "I know my way around". */
export function skipFirstWeek(record: FirstWeekRecord): FirstWeekRecord {
  return { ...record, skipped: true };
}

/** The helpful thing today points at, until it's tried. Null on day 1, on a game's day and with no first week. */
export function tipNow(view: FirstWeekView, eat: boolean): TipKey | null {
  const key = view.card && view.day !== null ? tour(eat)[view.day - 1] : null;
  return isTipKey(key) && !view.tried.has(key) ? key : null;
}

/** A meal reminder that carries the day's part of the tour has this in its id. */
export const FIRST_WEEK_REMINDER_TAG = '-new-';

export function firstWeekReminderId(reminderId: string, key: GuideKey): string {
  return `${reminderId}${FIRST_WEEK_REMINDER_TAG}${key}`;
}

export function isFirstWeekReminderId(id: string): boolean {
  return id.includes(FIRST_WEEK_REMINDER_TAG);
}

/** What a tapped reminder was about: a thing to try opens itself, a game is celebrated on Home (null). */
export function tipFromReminderId(id: string): TipKey | null {
  const key = id.split(FIRST_WEEK_REMINDER_TAG)[1];
  return isTipKey(key) ? key : null;
}

/** The day's part of the tour, for a reminder that day (not once it's tried or opened early; day 1 has none). */
export function guideOn(record: FirstWeekRecord | null, date: LocalDate, eat: boolean): TipKey | UnlockKey | null {
  if (!record || record.skipped) return null;
  const key = tour(eat)[firstWeekDay(record, date) - 1];
  if (isTipKey(key)) return record.tried.includes(key) ? null : key;
  if (isUnlockKey(key)) return record.early.includes(key) || record.seen.includes(key) ? null : key;
  return null;
}
