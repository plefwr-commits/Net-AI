// Stage 56: what a phone has already celebrated about streak freezes, so a
// freeze earned and a freeze that saved the streak each get their moment once.

import { addDays } from '@core/days.ts';
import {
  cleanFreezeRecord,
  earnedDue,
  markEarnedShown,
  markSavedShown,
  NO_FREEZE_RECORD,
  savedDue,
  towardNext,
} from '@core/freezes.ts';
import { computeStreak, FREEZE_EVERY } from '@core/streak.ts';

const D0 = '2026-11-30';
const d = (n: number) => addDays(D0, n);
/** Days with a meal, `from` to `to` days from D0. */
const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => d(from + i));

describe('the freeze record (Stage 56)', () => {
  it('keeps only dates, the last 12 of each list', () => {
    expect(cleanFreezeRecord(null)).toEqual(NO_FREEZE_RECORD);
    expect(cleanFreezeRecord('nope')).toEqual(NO_FREEZE_RECORD);
    expect(cleanFreezeRecord({ earned: [d(0), 'x', 3], saved: 'y' })).toEqual({ earned: [d(0)], saved: [] });
    const many = run(-20, 0);
    expect(cleanFreezeRecord({ earned: many, saved: many })).toEqual({ earned: many.slice(-12), saved: many.slice(-12) });
  });

  it('marks a day once', () => {
    const once = markEarnedShown(NO_FREEZE_RECORD, d(0));
    expect(markEarnedShown(once, d(0))).toEqual({ earned: [d(0)], saved: [] });
    expect(markSavedShown(once, d(-1))).toEqual({ earned: [d(0)], saved: [d(-1)] });
    expect(NO_FREEZE_RECORD).toEqual({ earned: [], saved: [] });
  });
});

describe('a freeze earned (Stage 56)', () => {
  it('is due on the day it was earned, once', () => {
    const streak = computeStreak(run(-4, 0), d(0));
    expect(streak.freezesEarnedOn).toEqual([d(0)]);
    expect(earnedDue(streak, NO_FREEZE_RECORD, d(0))).toBe(true);
    expect(earnedDue(streak, markEarnedShown(NO_FREEZE_RECORD, d(0)), d(0))).toBe(false);
  });

  it('is not due the next day, or on a day that earned nothing', () => {
    expect(earnedDue(computeStreak(run(-5, -1), d(0)), NO_FREEZE_RECORD, d(0))).toBe(false);
    expect(earnedDue(computeStreak(run(-3, 0), d(0)), NO_FREEZE_RECORD, d(0))).toBe(false);
  });

  it('is not due when all 3 are already held', () => {
    // 15 days in a row: earned on days 5 and 10 (1 + 2 = 3), so day 15 earns nothing more.
    const streak = computeStreak(run(-14, 0), d(0));
    expect(streak.freezes).toBe(3);
    expect(earnedDue(streak, NO_FREEZE_RECORD, d(0))).toBe(false);
  });
});

describe('a freeze that saved the streak (Stage 56)', () => {
  it('is due the day after, and the day after that, once', () => {
    const yesterday = computeStreak(run(-6, -2), d(0));
    expect(savedDue(yesterday, NO_FREEZE_RECORD, d(0))).toBe(d(-1));
    expect(savedDue(yesterday, markSavedShown(NO_FREEZE_RECORD, d(-1)), d(0))).toBeNull();
    // Quiet on Saturday, a meal on Sunday, opened Monday.
    const before = computeStreak([...run(-7, -3), d(-1)], d(0));
    expect(savedDue(before, NO_FREEZE_RECORD, d(0))).toBe(d(-2));
  });

  it('is no longer due 3 days on', () => {
    const streak = computeStreak([...run(-8, -4), d(-2), d(-1)], d(0));
    expect(streak.freezesUsedOn).toEqual([d(-3)]);
    expect(savedDue(streak, NO_FREEZE_RECORD, d(0))).toBeNull();
  });

  it('is never due once the streak has ended, or when no freeze was used', () => {
    expect(savedDue(computeStreak(run(-6, -3), d(0)), NO_FREEZE_RECORD, d(0))).toBeNull();
    expect(savedDue(computeStreak(run(-6, 0), d(0)), NO_FREEZE_RECORD, d(0))).toBeNull();
  });
});

describe('the crystal that fills (Stage 56)', () => {
  it('counts the days toward the next freeze, and none when all are held', () => {
    expect(towardNext(computeStreak(run(-2, 0), d(0)), FREEZE_EVERY)).toBe(3);
    expect(towardNext(computeStreak(run(-4, 0), d(0)), FREEZE_EVERY)).toBe(0);
    expect(towardNext(computeStreak([], d(0)), FREEZE_EVERY)).toBe(0);
    expect(towardNext(computeStreak(run(-11, 0), d(0)), FREEZE_EVERY)).toBe(0);
  });
});
