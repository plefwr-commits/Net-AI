// Stage 56: streak freezes you earn and keep. The rules live with the streak
// (core/streak.ts); this is what a phone has already celebrated for each
// account, so a freeze earned and a freeze that saved a streak each get their
// moment once.

import { addDays } from './days.ts';
import type { StreakResult } from './streak.ts';
import type { LocalDate } from './types.ts';

export interface FreezeRecord {
  /** Days a freeze was earned and its toast shown. */
  earned: LocalDate[];
  /** Days a freeze saved the streak and its moment shown. */
  saved: LocalDate[];
}

export const NO_FREEZE_RECORD: FreezeRecord = { earned: [], saved: [] };
/** Days kept per list; older ones can't come back. */
const KEEP = 12;
/** A freeze that saved the streak is shown on the next open within this many days (a log from a widget can come first). */
const SAVED_SHOWN_FOR = 2;

const isDate = (v: unknown): v is LocalDate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function cleanFreezeRecord(raw: unknown): FreezeRecord {
  if (typeof raw !== 'object' || raw === null) return NO_FREEZE_RECORD;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isDate).slice(-KEEP) : []);
  return { earned: list(r.earned), saved: list(r.saved) };
}

function add(list: readonly LocalDate[], day: LocalDate): LocalDate[] {
  return list.includes(day) ? [...list] : [...list, day].slice(-KEEP);
}

export const markEarnedShown = (record: FreezeRecord, day: LocalDate): FreezeRecord => ({ ...record, earned: add(record.earned, day) });
export const markSavedShown = (record: FreezeRecord, day: LocalDate): FreezeRecord => ({ ...record, saved: add(record.saved, day) });

/** A freeze earned today, not celebrated yet. */
export function earnedDue(streak: StreakResult, record: FreezeRecord, today: LocalDate): boolean {
  return streak.freezesEarnedOn.includes(today) && !record.earned.includes(today);
}

/**
 * The day a freeze just saved the streak, if its moment hasn't played: the
 * latest freeze used, yesterday or the day before, with the streak still alive.
 */
export function savedDue(streak: StreakResult, record: FreezeRecord, today: LocalDate): LocalDate | null {
  const last = streak.freezesUsedOn.at(-1);
  if (!last || streak.current === 0 || last < addDays(today, -SAVED_SHOWN_FOR) || last >= today) return null;
  return record.saved.includes(last) ? null : last;
}

/** Days with a meal toward the next freeze (0 to FREEZE_EVERY - 1), for the crystal that fills. */
export function towardNext(streak: StreakResult, every: number): number {
  return streak.toNextFreeze === null ? 0 : every - streak.toNextFreeze;
}
