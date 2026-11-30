// Day boundaries. A day is midnight to midnight in the device's current
// timezone; meals are stored as UTC instants plus the zone they were logged in.
// Everything here uses Intl only, so it runs the same on Hermes, Deno and Node.

import type { LocalDate } from './types.ts';

export interface LocalDateTime {
  date: LocalDate;
  /** Minutes after local midnight, 0..1439. */
  minutes: number;
}

const MS_PER_DAY = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(instantMs: number, timeZone: string): WallClock {
  const parts = formatterFor(timeZone).formatToParts(new Date(instantMs));
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((p) => p.type === type);
    if (!part) throw new Error(`Missing ${type} for ${timeZone}`);
    return Number(part.value);
  };
  const hour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: hour === 24 ? 0 : hour,
    minute: get('minute'),
    second: get('second'),
  };
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

function toLocalDate(year: number, month: number, day: number): LocalDate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** The local calendar date and time of an instant in a timezone. */
export function toLocal(instant: Date | number | string, timeZone: string): LocalDateTime {
  const ms = new Date(instant).getTime();
  if (Number.isNaN(ms)) throw new Error('Invalid instant');
  const w = wallClock(ms, timeZone);
  return { date: toLocalDate(w.year, w.month, w.day), minutes: w.hour * 60 + w.minute };
}

export function localDateOf(instant: Date | number | string, timeZone: string): LocalDate {
  return toLocal(instant, timeZone).date;
}

// ---------- Calendar arithmetic on LocalDate (timezone free) ----------

function parse(date: LocalDate): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Invalid local date: ${date}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function utcMidnight(date: LocalDate): number {
  const [y, m, d] = parse(date);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMidnight(ms: number): LocalDate {
  const d = new Date(ms);
  return toLocalDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function isValidLocalDate(date: string): boolean {
  try {
    return fromUtcMidnight(utcMidnight(date)) === date;
  } catch {
    return false;
  }
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtcMidnight(utcMidnight(date) + days * MS_PER_DAY);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((utcMidnight(to) - utcMidnight(from)) / MS_PER_DAY);
}

/** ISO weekday: Monday = 1 ... Sunday = 7. */
export function isoWeekday(date: LocalDate): number {
  const day = new Date(utcMidnight(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

/** The Monday that starts the week (Monday to Sunday) containing `date`. */
export function weekStart(date: LocalDate): LocalDate {
  return addDays(date, 1 - isoWeekday(date));
}

/** Days since 1970-01-01, for stable rotations keyed by date. */
export function dayNumber(date: LocalDate): number {
  return Math.round(utcMidnight(date) / MS_PER_DAY);
}

// ---------- Local wall time to instant (DST aware) ----------

function offsetMs(instantMs: number, timeZone: string): number {
  const w = wallClock(instantMs, timeZone);
  const wallAsUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return wallAsUtc - Math.floor(instantMs / 1000) * 1000;
}

/**
 * The instant at which the wall clock in `timeZone` reads `date` at
 * `minutes` after midnight. On a spring-forward gap it lands just after the gap.
 */
export function localTimeToInstant(date: LocalDate, minutes: number, timeZone: string): Date {
  const [y, m, d] = parse(date);
  const wallAsUtc = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const first = offsetMs(wallAsUtc, timeZone);
  let guess = wallAsUtc - first;
  const second = offsetMs(guess, timeZone);
  if (second !== first) guess = wallAsUtc - second;
  return new Date(guess);
}

/** [start, end) instants of a local day. Days can be 23 or 25 hours long. */
export function localDayRange(date: LocalDate, timeZone: string): { start: Date; end: Date } {
  return {
    start: localTimeToInstant(date, 0, timeZone),
    end: localTimeToInstant(addDays(date, 1), 0, timeZone),
  };
}
