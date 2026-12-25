// Stage 54: the first week's rules. Everything that helps is open from day 1,
// each day points at one thing to try, and only the two games come later.

import {
  cleanFirstWeek,
  FIRST_WEEK_DAYS,
  FIRST_WEEK_ENDS_AFTER,
  firstDaysLogged,
  firstWeekDay,
  firstWeekNow,
  firstWeekReminderId,
  guideOn,
  isFirstWeekReminderId,
  isTipKey,
  isUnlockKey,
  markCelebrated,
  markTried,
  newFirstWeek,
  openEarly,
  skipFirstWeek,
  TIP_KEYS,
  tipFromReminderId,
  tipNow,
  tour,
  UNLOCK_KEYS,
  UNLOCKS,
  unlockDay,
} from '@core/firstWeek.ts';
import { addDays } from '@core/days.ts';

const START = '2026-12-07';
const day = (n: number) => addDays(START, n - 1);
const week = newFirstWeek(START);

describe('the first week (Stage 54)', () => {
  it('only ever makes the games wait: the daily gift on day 4, trophies on day 7', () => {
    expect(UNLOCKS.map((u) => [u.key, u.day])).toEqual([
      ['quests', 4],
      ['wrapped', 7],
    ]);
    expect(FIRST_WEEK_DAYS).toBe(7);
    expect(UNLOCK_KEYS.map(unlockDay)).toEqual([4, 7]);
    expect(isUnlockKey('quests')).toBe(true);
    for (const helpful of TIP_KEYS) expect(isUnlockKey(helpful)).toBe(false);
  });

  it('points at one thing a day, with each game on the day it arrives', () => {
    for (const eat of [true, false]) {
      const days = tour(eat);
      expect(days).toHaveLength(FIRST_WEEK_DAYS);
      expect(new Set(days).size).toBe(FIRST_WEEK_DAYS);
      for (const key of UNLOCK_KEYS) expect(days[unlockDay(key) - 1]).toBe(key);
    }
    expect(tour(true)).toEqual(['start', 'dinner', 'coach', 'quests', 'power', 'why', 'wrapped']);
    // Without the pages of "What should I eat?" and "Why do I feel like this?".
    expect(tour(false)).toEqual(['start', 'cook', 'coach', 'quests', 'power', 'feel', 'wrapped']);
  });

  it('opens everything when there is no first week (set up before Stage 54, or a new phone)', () => {
    const view = firstWeekNow(null, day(1));
    expect(view.day).toBeNull();
    expect([...view.open]).toEqual([...UNLOCK_KEYS]);
    expect(view.card).toBe(false);
    expect(view.fresh).toEqual([]);
    expect(view.next).toBeNull();
    expect(view.graduate).toBe(false);
    expect(tipNow(view, true)).toBeNull();
  });

  it('starts day 1 with only the games still to come', () => {
    const view = firstWeekNow(week, day(1));
    expect(view.day).toBe(1);
    expect(view.open.size).toBe(0);
    expect(view.fresh).toEqual([]);
    expect(view.next).toEqual({ key: 'quests', day: 4 });
    expect(view.card).toBe(true);
    expect(view.graduate).toBe(false);
    expect(tipNow(view, true)).toBeNull();
  });

  it("points at the day's thing until it's tried", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => tipNow(firstWeekNow(week, day(n)), true))).toEqual([null, 'dinner', 'coach', null, 'power', 'why', null]);
    expect([2, 6].map((n) => tipNow(firstWeekNow(week, day(n)), false))).toEqual(['cook', 'feel']);
    const tried = markTried(week, 'dinner', day(2));
    expect(tried.tried).toEqual(['dinner']);
    expect(tipNow(firstWeekNow(tried, day(2)), true)).toBeNull();
    expect(tipNow(firstWeekNow(tried, day(3)), true)).toBe('coach');
  });

  it('notes what was tried once, ahead of its day too, and only while the week is on', () => {
    const ahead = markTried(markTried(week, 'why', day(1)), 'coach', day(1));
    expect(ahead.tried).toEqual(['coach', 'why']);
    expect([...firstWeekNow(ahead, day(2)).tried]).toEqual(['coach', 'why']);
    expect(markTried(ahead, 'coach', day(2))).toBe(ahead);
    expect(markTried(week, 'coach', day(8))).toBe(week);
    const hidden = skipFirstWeek(week);
    expect(markTried(hidden, 'coach', day(2))).toBe(hidden);
  });

  it('brings a game on its day, and keeps it new until it is celebrated', () => {
    expect(firstWeekNow(week, day(3)).fresh).toEqual([]);
    const view = firstWeekNow(week, day(4));
    expect([...view.open]).toEqual(['quests']);
    expect(view.fresh).toEqual(['quests']);
    expect(view.next).toEqual({ key: 'wrapped', day: 7 });
    const seen = markCelebrated(week, day(4));
    expect(seen.seen).toEqual(['quests']);
    expect(seen.graduated).toBe(false);
    expect(firstWeekNow(seen, day(5)).fresh).toEqual([]);
  });

  it("opens the games early for someone who can't wait, and never celebrates them again on their day", () => {
    const first = openEarly(week, day(1));
    expect(first.opened).toBe('quests');
    expect(first.record.early).toEqual(['quests']);
    expect(first.record.seen).toEqual(['quests']);
    expect(firstWeekNow(first.record, day(1)).open.has('quests')).toBe(true);
    expect(firstWeekNow(first.record, day(1)).next).toEqual({ key: 'wrapped', day: 7 });
    expect(firstWeekNow(first.record, day(4)).fresh).toEqual([]);
    // No waiting for tomorrow: the next one opens the same day.
    const second = openEarly(first.record, day(1));
    expect(second.opened).toBe('wrapped');
    expect(firstWeekNow(second.record, day(1)).next).toBeNull();
    expect(openEarly(second.record, day(1))).toEqual({ record: second.record, opened: null });
  });

  it('finishes the week on day 7 with a celebration, once', () => {
    const view = firstWeekNow(markCelebrated(week, day(6)), day(7));
    expect(view.day).toBe(7);
    expect(view.open.size).toBe(UNLOCK_KEYS.length);
    expect(view.fresh).toEqual(['wrapped']);
    expect(view.next).toBeNull();
    expect(view.graduate).toBe(true);
    expect(view.card).toBe(true);

    const done = markCelebrated(markCelebrated(week, day(6)), day(7));
    expect(done.graduated).toBe(true);
    expect(firstWeekNow(done, day(7)).graduate).toBe(false);
    expect(firstWeekNow(done, day(7)).fresh).toEqual([]);
  });

  it('still celebrates the week when both games were opened early', () => {
    const record = openEarly(openEarly(week, day(1)).record, day(2)).record;
    expect(firstWeekNow(record, day(6)).graduate).toBe(false);
    expect(firstWeekNow(record, day(7)).graduate).toBe(true);
    expect(firstWeekNow(record, day(7)).fresh).toEqual([]);
  });

  it('drops the card after day 7, and ends quietly after a long time away', () => {
    expect(firstWeekNow(week, day(8)).card).toBe(false);
    expect(firstWeekNow(week, day(8)).graduate).toBe(true);
    expect(firstWeekNow(week, day(FIRST_WEEK_ENDS_AFTER)).day).toBe(FIRST_WEEK_ENDS_AFTER);
    const gone = firstWeekNow(week, day(FIRST_WEEK_ENDS_AFTER + 1));
    expect(gone.day).toBeNull();
    expect(gone.fresh).toEqual([]);
    expect(gone.graduate).toBe(false);
    expect(gone.open.size).toBe(UNLOCK_KEYS.length);
  });

  it('opens both games and puts the tour away for someone who knows their way around', () => {
    const view = firstWeekNow(skipFirstWeek(week), day(2));
    expect(view.day).toBeNull();
    expect(view.open.size).toBe(UNLOCK_KEYS.length);
    expect(view.card).toBe(false);
    expect(view.fresh).toEqual([]);
    expect(guideOn(skipFirstWeek(week), day(3), true)).toBeNull();
  });

  it('never goes below day 1, even after flying back a time zone', () => {
    expect(firstWeekDay(week, addDays(START, -1))).toBe(1);
    expect(firstWeekNow(week, addDays(START, -1)).open.size).toBe(0);
  });

  it("says the day's part of the tour, for that day's first reminder", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => guideOn(week, day(n), true))).toEqual([null, 'dinner', 'coach', 'quests', 'power', 'why', 'wrapped', null]);
    expect(guideOn(week, day(2), false)).toBe('cook');
    expect(guideOn(null, day(2), true)).toBeNull();
    // Already tried, or opened early: nothing to say that day.
    expect(guideOn(markTried(week, 'dinner', day(1)), day(2), true)).toBeNull();
    expect(guideOn(openEarly(week, day(1)).record, day(4), true)).toBeNull();
    const id = firstWeekReminderId('net-ai-reminder-2026-12-08-750', 'dinner');
    expect(id).toBe('net-ai-reminder-2026-12-08-750-new-dinner');
    expect(isFirstWeekReminderId(id)).toBe(true);
    expect(isFirstWeekReminderId('net-ai-reminder-2026-12-08-750')).toBe(false);
  });

  it('knows which page a tapped reminder is about: a tip has one, a game is celebrated on Home', () => {
    const base = 'net-ai-reminder-2026-12-08-750';
    for (const key of TIP_KEYS) expect(tipFromReminderId(firstWeekReminderId(base, key))).toBe(key);
    for (const key of UNLOCK_KEYS) expect(tipFromReminderId(firstWeekReminderId(base, key))).toBeNull();
    expect(tipFromReminderId(base)).toBeNull();
    expect(isTipKey('start')).toBe(false);
  });

  it('counts her own first seven days, however late the week-done moment comes', () => {
    const seven = [1, 2, 3, 4, 5, 6, 7].map((n) => day(n));
    // Day 8, before breakfast: all seven were there.
    expect(firstDaysLogged(8, day(8), seven)).toEqual({ count: 7, every: true });
    expect(firstDaysLogged(9, day(9), [...seven, day(8), day(9)])).toEqual({ count: 7, every: true });
    // Day 7, with today still to come: nothing has been missed yet.
    expect(firstDaysLogged(7, day(7), seven.slice(0, 6))).toEqual({ count: 6, every: true });
    expect(firstDaysLogged(7, day(7), [day(1), day(3), day(7)])).toEqual({ count: 3, every: false });
    // A day before she started isn't part of it.
    expect(firstDaysLogged(8, day(8), [day(0), day(2)])).toEqual({ count: 1, every: false });
  });

  it('reads a stored record carefully', () => {
    expect(cleanFirstWeek(null)).toBeNull();
    expect(cleanFirstWeek('x')).toBeNull();
    expect(cleanFirstWeek({ start: 'yesterday' })).toBeNull();
    expect(cleanFirstWeek({ start: START })).toEqual(week);
    expect(cleanFirstWeek({ start: START, early: ['wrapped', 'nope', 'quests'], seen: 'quests', tried: ['why', 'x', 'coach'], graduated: 'yes', skipped: true })).toEqual({
      start: START,
      early: ['quests', 'wrapped'],
      seen: [],
      tried: ['coach', 'why'],
      graduated: false,
      skipped: true,
    });
    const round = markTried(openEarly(week, day(1)).record, 'coach', day(1));
    expect(cleanFirstWeek(JSON.parse(JSON.stringify(round)))).toEqual(round);
  });

  it('keeps the games of someone who was in the middle of the old first week', () => {
    // Day 3 of the week as it was before: Quests had opened on day 2.
    const old = cleanFirstWeek({ start: START, early: [], earlyOn: null, seen: ['quests', 'coach'], graduated: false, skipped: false });
    expect(old).toEqual({ ...week, seen: ['quests'] });
    const view = firstWeekNow(old, day(3));
    expect(view.open.has('quests')).toBe(true);
    expect(view.next).toEqual({ key: 'wrapped', day: 7 });
    expect(firstWeekNow(old, day(4)).fresh).toEqual([]);
    expect(guideOn(old, day(4), true)).toBeNull();
  });
});
