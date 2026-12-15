// Stage 55: welcome back. Someone who hasn't logged for a few days comes back
// to a warm welcome, not a dead flame, and a short comeback run to finish:
//
//   - Away: no meal for at least AWAY_DAYS whole app days, and none yet today.
//   - The comeback run starts on the first day back with a meal. A meal on
//     RUN_DAYS different days inside RUN_WINDOW app days finishes it, worth
//     COMEBACK_XP and a step toward the Bounce back badge.
//   - A run that doesn't finish in its window just ends. Nothing is lost.
//
// Everything is worked out from the days with a meal, so it's the same on
// every phone, and a run counts the day it finishes. It only ever rewards
// showing up again: the days away earn nothing, and logging those days would
// have earned more XP than a finished run, so being away never pays.

import { addDays, daysBetween } from './days.ts';
import { DEFAULT_REMINDER_MINUTES, REMINDER_ID_PREFIX } from './reminders.ts';
import type { LocalDate } from './types.ts';

/** Whole app days with no meal that make a comeback. */
export const AWAY_DAYS = 3;
/** Days with a meal that finish a comeback run. */
export const RUN_DAYS = 3;
/** App days a comeback run has, counting the first day back. */
export const RUN_WINDOW = 7;
/** XP a finished comeback run is worth. */
export const COMEBACK_XP = 50;

export interface ComebackRun {
  /** The last day with a meal before the time away: names this comeback on every phone. */
  key: LocalDate;
  /** The first day back with a meal (day 1). */
  start: LocalDate;
  /** Whole app days with no meal before it. */
  daysAway: number;
  /** Days with a meal that count toward the run, oldest first (at most RUN_DAYS). */
  days: LocalDate[];
  /** The day the run finished, or null. */
  doneOn: LocalDate | null;
  /** The run's last day. */
  ends: LocalDate;
}

function sortedDays(dates: Iterable<LocalDate>, today?: LocalDate): LocalDate[] {
  const set = new Set<LocalDate>();
  for (const date of dates) if (today === undefined || date <= today) set.add(date);
  return [...set].sort();
}

/** Every comeback run in someone's history, oldest first. */
export function comebackRuns(dates: Iterable<LocalDate>): ComebackRun[] {
  const days = sortedDays(dates);
  const runs: ComebackRun[] = [];
  const starts: number[] = [];
  for (let i = 1; i < days.length; i++) {
    if (daysBetween(days[i - 1], days[i]) - 1 >= AWAY_DAYS) starts.push(i);
  }
  starts.forEach((at, n) => {
    const start = days[at];
    const ends = addDays(start, RUN_WINDOW - 1);
    // A run stops where the next comeback starts.
    const stop = starts[n + 1] ?? days.length;
    const counted = days.slice(at, stop).filter((d) => d <= ends).slice(0, RUN_DAYS);
    runs.push({
      key: days[at - 1],
      start,
      daysAway: daysBetween(days[at - 1], start) - 1,
      days: counted,
      doneOn: counted.length >= RUN_DAYS ? counted[RUN_DAYS - 1] : null,
      ends,
    });
  });
  return runs;
}

/** Finished comeback runs, all time (the Bounce back badge). */
export function comebacksDone(dates: Iterable<LocalDate>): number {
  return comebackRuns(dates).filter((r) => r.doneOn !== null).length;
}

/** XP from finished comeback runs. */
export function comebackXp(dates: Iterable<LocalDate>): number {
  return comebacksDone(dates) * COMEBACK_XP;
}

export type ComebackView =
  | { state: 'none' }
  /** Back in the app after time away, nothing logged yet today. */
  | { state: 'away'; key: LocalDate; daysAway: number }
  /** On a comeback run (shown through the day it finishes). */
  | { state: 'run'; key: LocalDate; run: ComebackRun; day: number; loggedToday: boolean; finishedToday: boolean };

/** Where someone is today: away, on a comeback run, or neither. */
export function comebackNow(dates: Iterable<LocalDate>, today: LocalDate): ComebackView {
  const days = sortedDays(dates, today);
  const last = days.at(-1);
  if (last === undefined) return { state: 'none' };
  const loggedToday = last === today;
  if (!loggedToday) {
    const daysAway = daysBetween(last, today) - 1;
    if (daysAway >= AWAY_DAYS) return { state: 'away', key: last, daysAway };
  }
  const run = comebackRuns(days).at(-1);
  if (!run || today > run.ends) return { state: 'none' };
  if (run.doneOn !== null && run.doneOn !== today) return { state: 'none' };
  return { state: 'run', key: run.key, run, day: run.days.length, loggedToday, finishedToday: run.doneOn === today };
}

/** Days a run still has after today, today not counted (0 on its last day). */
export function runDaysToGo(run: ComebackRun, today: LocalDate): number {
  return Math.max(0, daysBetween(today, run.ends));
}

// ---- Come-back notes (Part 2). Meal reminders cover the 7 days after the app
// is opened and then stop on purpose. Two friendly notes follow, then nothing:
// one 9 days after the last open and one 20 days after it. Every open moves
// them out again, so someone who keeps opening the app never gets one.

/** Days after the last open that the come-back notes go. */
export const COMEBACK_NOTE_DAYS = [9, 20] as const;
const NOTE_TAG = '-comeback-';

/** The date leads, like every reminder's id ("...2026-12-24-comeback-1"). */
export function comebackNoteId(date: LocalDate, n: number): string {
  return `${REMINDER_ID_PREFIX}${date}${NOTE_TAG}${n}`;
}

export function isComebackNoteId(id: string): boolean {
  return id.startsWith(REMINDER_ID_PREFIX) && id.includes(NOTE_TAG);
}

export interface PlannedNote {
  id: string;
  date: LocalDate;
  minutes: number;
  /** 1 for the first note, 2 for the second. */
  n: number;
}

/**
 * The notes to have scheduled after an open today: at the first meal slot
 * with its reminder on (app-day minutes), or 12:30pm without one. Only for
 * someone who has logged before.
 */
export function planComebackNotes(input: { today: LocalDate; slotStart: number | null; hasLogged: boolean }): PlannedNote[] {
  if (!input.hasLogged) return [];
  const minutes = input.slotStart ?? DEFAULT_REMINDER_MINUTES;
  return COMEBACK_NOTE_DAYS.map((days, i) => {
    const date = addDays(input.today, days);
    return { id: comebackNoteId(date, i + 1), date, minutes, n: i + 1 };
  });
}

// ---- What this phone has already shown, per account.

export interface ComebackRecord {
  /** Comebacks (by key) whose welcome was shown. */
  welcomed: LocalDate[];
  /** Comebacks (by key) whose finish was celebrated. */
  celebrated: LocalDate[];
}

export const NO_COMEBACK_RECORD: ComebackRecord = { welcomed: [], celebrated: [] };
/** Keys kept per list; older ones can't come back. */
const KEEP = 12;

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function cleanComebackRecord(raw: unknown): ComebackRecord {
  if (typeof raw !== 'object' || raw === null) return NO_COMEBACK_RECORD;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isDate).slice(-KEEP) : []);
  return { welcomed: list(r.welcomed), celebrated: list(r.celebrated) };
}

function add(list: readonly LocalDate[], key: LocalDate): LocalDate[] {
  return list.includes(key) ? [...list] : [...list, key].slice(-KEEP);
}

export const markWelcomed = (record: ComebackRecord, key: LocalDate): ComebackRecord => ({ ...record, welcomed: add(record.welcomed, key) });
export const markCelebrated = (record: ComebackRecord, key: LocalDate): ComebackRecord => ({ ...record, celebrated: add(record.celebrated, key) });

/**
 * The welcome shows once per comeback: when someone opens the app after time
 * away, or on the first day back if they logged before opening (a widget, Siri
 * or the watch). Back for a day or more already, it doesn't.
 */
export function welcomeDue(view: ComebackView, record: ComebackRecord, today: LocalDate): boolean {
  if (view.state === 'away') return !record.welcomed.includes(view.key);
  if (view.state === 'run') return view.run.start === today && view.day === 1 && !record.welcomed.includes(view.key);
  return false;
}

/** The finish is celebrated once, on the day it happens. */
export function finishDue(view: ComebackView, record: ComebackRecord): boolean {
  return view.state === 'run' && view.finishedToday && !record.celebrated.includes(view.key);
}
