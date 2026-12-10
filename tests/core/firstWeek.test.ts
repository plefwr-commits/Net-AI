// Stage 54: the first week's rules. One new thing opens each day for a week,
// one early open a day, and no record means everything is open.

import {
  cleanFirstWeek,
  FIRST_WEEK_DAYS,
  FIRST_WEEK_ENDS_AFTER,
  firstWeekDay,
  firstWeekNow,
  firstWeekReminderId,
  isFirstWeekReminderId,
  isUnlockKey,
  markCelebrated,
  newFirstWeek,
  openEarly,
  skipFirstWeek,
  UNLOCK_KEYS,
  UNLOCKS,
  unlockDay,
  unlockOn,
} from '@core/firstWeek.ts';
import { addDays } from '@core/days.ts';

const START = '2026-12-07';
const day = (n: number) => addDays(START, n - 1);
const week = newFirstWeek(START);

describe('the first week (Stage 54)', () => {
  it('opens one thing a day, days 2 to 7, in a fixed order', () => {
    expect(UNLOCKS.map((u) => [u.key, u.day])).toEqual([
      ['quests', 2],
      ['coach', 3],
      ['power', 4],
      ['cook', 5],
      ['feel', 6],
      ['wrapped', 7],
    ]);
    expect(FIRST_WEEK_DAYS).toBe(7);
    expect(UNLOCK_KEYS.map(unlockDay)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(isUnlockKey('coach')).toBe(true);
    expect(isUnlockKey('checkin')).toBe(false);
  });

  it('opens everything when there is no first week (set up before Stage 54, or a new phone)', () => {
    const view = firstWeekNow(null, day(1));
    expect(view.day).toBeNull();
    expect([...view.open]).toEqual([...UNLOCK_KEYS]);
    expect(view.card).toBe(false);
    expect(view.fresh).toEqual([]);
    expect(view.next).toBeNull();
    expect(view.canOpenEarly).toBe(false);
    expect(view.graduate).toBe(false);
  });

  it('starts day 1 with the basics only, and Quests next', () => {
    const view = firstWeekNow(week, day(1));
    expect(view.day).toBe(1);
    expect(view.open.size).toBe(0);
    expect(view.today).toBeNull();
    expect(view.fresh).toEqual([]);
    expect(view.next).toEqual({ key: 'quests', day: 2 });
    expect(view.canOpenEarly).toBe(true);
    expect(view.card).toBe(true);
    expect(view.graduate).toBe(false);
  });

  it("opens each day's thing on its day, and keeps what's new until it's celebrated", () => {
    const view = firstWeekNow(week, day(3));
    expect(view.day).toBe(3);
    expect([...view.open]).toEqual(['quests', 'coach']);
    expect(view.today).toBe('coach');
    // Away on day 2: both are new.
    expect(view.fresh).toEqual(['quests', 'coach']);
    expect(view.next).toEqual({ key: 'power', day: 4 });

    const seen = markCelebrated(week, day(3));
    expect(seen.seen).toEqual(['quests', 'coach']);
    expect(firstWeekNow(seen, day(3)).fresh).toEqual([]);
    expect(firstWeekNow(seen, day(4)).fresh).toEqual(['power']);
  });

  it('opens the next thing early once a day, and never celebrates it again on its day', () => {
    const first = openEarly(week, day(1));
    expect(first.opened).toBe('quests');
    expect(first.record.early).toEqual(['quests']);
    expect(first.record.seen).toEqual(['quests']);
    expect(first.record.earlyOn).toBe(day(1));

    const view = firstWeekNow(first.record, day(1));
    expect(view.open.has('quests')).toBe(true);
    expect(view.next).toEqual({ key: 'coach', day: 3 });
    expect(view.canOpenEarly).toBe(false);
    expect(view.openedEarlyToday).toBe(true);
    // A second tap the same day does nothing.
    expect(openEarly(first.record, day(1))).toEqual({ record: first.record, opened: null });

    // Day 2: Quests are already open and already seen, and a new early open is there.
    const two = firstWeekNow(first.record, day(2));
    expect(two.fresh).toEqual([]);
    expect(two.canOpenEarly).toBe(true);
    expect(two.openedEarlyToday).toBe(false);
    expect(openEarly(first.record, day(2)).opened).toBe('coach');
  });

  it('finishes the week on day 7 with a celebration, once', () => {
    const view = firstWeekNow(markCelebrated(week, day(6)), day(7));
    expect(view.day).toBe(7);
    expect(view.open.size).toBe(UNLOCK_KEYS.length);
    expect(view.fresh).toEqual(['wrapped']);
    expect(view.next).toBeNull();
    expect(view.canOpenEarly).toBe(false);
    expect(view.graduate).toBe(true);
    expect(view.card).toBe(true);

    const done = markCelebrated(markCelebrated(week, day(6)), day(7));
    expect(done.graduated).toBe(true);
    expect(firstWeekNow(done, day(7)).graduate).toBe(false);
    expect(firstWeekNow(done, day(7)).fresh).toEqual([]);
  });

  it('still celebrates a week finished early by opening everything ahead', () => {
    let record = week;
    for (let d = 1; d <= 6; d += 1) record = openEarly(record, day(d)).record;
    expect(record.early).toEqual([...UNLOCK_KEYS]);
    expect(firstWeekNow(record, day(6)).next).toBeNull();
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

  it('opens everything at once on "Open everything now"', () => {
    const skipped = skipFirstWeek(week);
    const view = firstWeekNow(skipped, day(2));
    expect(view.day).toBeNull();
    expect(view.open.size).toBe(UNLOCK_KEYS.length);
    expect(view.card).toBe(false);
    expect(view.fresh).toEqual([]);
    expect(unlockOn(skipped, day(3))).toBeNull();
  });

  it('never goes below day 1, even after flying back a time zone', () => {
    expect(firstWeekDay(week, addDays(START, -1))).toBe(1);
    expect(firstWeekNow(week, addDays(START, -1)).open.size).toBe(0);
  });

  it('says what opens on a day, for that morning reminder', () => {
    expect(unlockOn(week, day(1))).toBeNull();
    expect(unlockOn(week, day(2))).toBe('quests');
    expect(unlockOn(week, day(7))).toBe('wrapped');
    expect(unlockOn(week, day(8))).toBeNull();
    expect(unlockOn(null, day(2))).toBeNull();
    // Opened early: nothing to announce that morning.
    expect(unlockOn(openEarly(week, day(1)).record, day(2))).toBeNull();
    const id = firstWeekReminderId('net-ai-reminder-2026-12-08-750', 'quests');
    expect(id).toBe('net-ai-reminder-2026-12-08-750-new-quests');
    expect(isFirstWeekReminderId(id)).toBe(true);
    expect(isFirstWeekReminderId('net-ai-reminder-2026-12-08-750')).toBe(false);
  });

  it('reads a stored record carefully', () => {
    expect(cleanFirstWeek(null)).toBeNull();
    expect(cleanFirstWeek('x')).toBeNull();
    expect(cleanFirstWeek({ start: 'yesterday' })).toBeNull();
    expect(cleanFirstWeek({ start: START })).toEqual(week);
    expect(
      cleanFirstWeek({ start: START, early: ['coach', 'nope', 'quests'], earlyOn: 'x', seen: 'quests', graduated: 'yes', skipped: true }),
    ).toEqual({ start: START, early: ['quests', 'coach'], earlyOn: null, seen: [], graduated: false, skipped: true });
    const round = openEarly(week, day(1)).record;
    expect(cleanFirstWeek(JSON.parse(JSON.stringify(round)))).toEqual(round);
  });
});
