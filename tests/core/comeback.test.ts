// Stage 55: welcome back. Away after 3 whole days with no meal; a comeback run
// is 3 days with a meal inside 7 app days, worth 50 XP and the Bounce back badge.

import {
  AWAY_DAYS,
  cleanComebackRecord,
  COMEBACK_XP,
  COMEBACK_NOTE_DAYS,
  comebackNoteId,
  comebackNow,
  comebackRuns,
  comebacksDone,
  comebackXp,
  finishDue,
  isComebackNoteId,
  markCelebrated,
  markWelcomed,
  NO_COMEBACK_RECORD,
  planComebackNotes,
  RUN_DAYS,
  RUN_WINDOW,
  runDaysToGo,
  welcomeDue,
} from '@core/comeback.ts';
import { addDays } from '@core/days.ts';
import { allXp, dayXp } from '@core/levels.ts';
import { DEFAULT_REMINDER_MINUTES, isStreakSaverId, REMINDER_ID_PREFIX } from '@core/reminders.ts';

const D0 = '2026-12-01';
const d = (n: number) => addDays(D0, n);
const dates = (...ns: number[]) => ns.map(d);

describe('comeback runs (Stage 55)', () => {
  it('uses 3 days away, 3 days back inside 7, and 50 XP', () => {
    expect([AWAY_DAYS, RUN_DAYS, RUN_WINDOW, COMEBACK_XP]).toEqual([3, 3, 7, 50]);
  });

  it('starts a comeback after 3 whole days with no meal, not 2', () => {
    expect(comebackRuns(dates(0, 3))).toEqual([]);
    expect(comebackRuns(dates(0, 4))).toEqual([{ key: d(0), start: d(4), daysAway: 3, days: [d(4)], doneOn: null, ends: d(10) }]);
  });

  it('finishes on the third day back inside the window, in any order of days', () => {
    const [run] = comebackRuns(dates(0, 5, 8, 11));
    expect(run).toMatchObject({ start: d(5), days: [d(5), d(8), d(11)], doneOn: d(11), ends: d(11) });
    // The third day a day late doesn't count.
    expect(comebackRuns(dates(0, 5, 8, 12))[0]).toMatchObject({ days: [d(5), d(8)], doneOn: null });
  });

  it('stops a run where the next comeback starts', () => {
    // Back on 5, away 6 to 9 (4 days), back on 10 and 11: the first run never finishes.
    const runs = comebackRuns(dates(0, 5, 10, 11));
    expect(runs.map((r) => [r.start, r.days.length, r.doneOn])).toEqual([
      [d(5), 1, null],
      [d(10), 2, null],
    ]);
  });

  it('counts finished runs for the badge and XP, ignoring repeats and order', () => {
    const history = dates(14, 0, 4, 5, 6, 6, 10, 15, 16, 30);
    expect(comebacksDone(history)).toBe(2);
    expect(comebackXp(history)).toBe(100);
    expect(comebacksDone([])).toBe(0);
  });

  it('adds comeback XP to the level, only from days with a meal', () => {
    const day = (n: number, meals = 1) => ({ date: d(n), mealCount: meals, proteinG: 0, swapsMade: 0 });
    const days = [day(0), day(4), day(5), day(6)];
    expect(allXp({ days })).toBe(days.reduce((n, x) => n + dayXp(x), 0) + COMEBACK_XP);
    // An empty day in between is not a day with a meal.
    expect(allXp({ days: [day(0), day(2, 0), day(4), day(5), day(6)] })).toBe(allXp({ days }));
    // Days without a date (older callers) earn no comeback XP.
    expect(allXp({ days: days.map(({ date: _date, ...rest }) => rest) })).toBe(allXp({ days }) - COMEBACK_XP);
  });
});

describe('where someone is today', () => {
  it('is nothing for someone who never logged or logs every day', () => {
    expect(comebackNow([], d(5))).toEqual({ state: 'none' });
    expect(comebackNow(dates(0, 1, 2, 3, 4), d(5))).toEqual({ state: 'none' });
  });

  it('is away after 3 whole days with nothing, until a meal today', () => {
    expect(comebackNow(dates(0), d(3))).toEqual({ state: 'none' });
    expect(comebackNow(dates(0), d(4))).toEqual({ state: 'away', key: d(0), daysAway: 3 });
    expect(comebackNow(dates(0), d(20))).toEqual({ state: 'away', key: d(0), daysAway: 19 });
  });

  it('is on a run from the first day back, through the day it finishes', () => {
    const one = comebackNow(dates(0, 4), d(4));
    expect(one).toMatchObject({ state: 'run', key: d(0), day: 1, loggedToday: true, finishedToday: false });
    expect(comebackNow(dates(0, 4), d(5))).toMatchObject({ state: 'run', day: 1, loggedToday: false });
    expect(comebackNow(dates(0, 4, 5, 7), d(7))).toMatchObject({ state: 'run', day: 3, finishedToday: true });
    expect(comebackNow(dates(0, 4, 5, 7), d(8))).toEqual({ state: 'none' });
  });

  it('keeps a run to its last day, and time away again starts a new comeback', () => {
    expect(comebackNow(dates(0, 4, 7), d(10))).toMatchObject({ state: 'run', day: 2, loggedToday: false });
    expect(comebackNow(dates(0, 4, 5), d(9))).toEqual({ state: 'away', key: d(5), daysAway: 3 });
    expect(comebackNow(dates(0, 4, 5, 9), d(9))).toMatchObject({ state: 'run', key: d(5), day: 1 });
  });

  it('ignores days after today (travel)', () => {
    expect(comebackNow([...dates(0), d(9)], d(5))).toEqual({ state: 'away', key: d(0), daysAway: 4 });
  });

  it('counts the days a run still has after today', () => {
    const view = comebackNow(dates(0, 4), d(4));
    if (view.state !== 'run') throw new Error('expected a run');
    expect(runDaysToGo(view.run, d(4))).toBe(6);
    expect(runDaysToGo(view.run, d(10))).toBe(0);
  });
});

describe('what this phone has shown', () => {
  it('welcomes once per comeback, away or on the first day back', () => {
    const away = comebackNow(dates(0), d(5));
    expect(welcomeDue(away, NO_COMEBACK_RECORD, d(5))).toBe(true);
    expect(welcomeDue(away, markWelcomed(NO_COMEBACK_RECORD, d(0)), d(5))).toBe(false);
    // Logged from a widget before opening: still welcomed that day.
    expect(welcomeDue(comebackNow(dates(0, 5), d(5)), NO_COMEBACK_RECORD, d(5))).toBe(true);
    // Back since yesterday already: no welcome.
    expect(welcomeDue(comebackNow(dates(0, 5), d(6)), NO_COMEBACK_RECORD, d(6))).toBe(false);
    expect(welcomeDue(comebackNow(dates(0, 1), d(1)), NO_COMEBACK_RECORD, d(1))).toBe(false);
  });

  it('celebrates a finish once, on its day', () => {
    const done = comebackNow(dates(0, 4, 5, 6), d(6));
    expect(finishDue(done, NO_COMEBACK_RECORD)).toBe(true);
    expect(finishDue(done, markCelebrated(NO_COMEBACK_RECORD, d(0)))).toBe(false);
    expect(finishDue(comebackNow(dates(0, 4, 5), d(5)), NO_COMEBACK_RECORD)).toBe(false);
  });

  it('reads a stored record safely and keeps the last 12 keys', () => {
    expect(cleanComebackRecord(null)).toEqual(NO_COMEBACK_RECORD);
    expect(cleanComebackRecord({ welcomed: ['2026-12-01', 3, 'x'], celebrated: 'no' })).toEqual({ welcomed: ['2026-12-01'], celebrated: [] });
    let record = NO_COMEBACK_RECORD;
    for (let i = 0; i < 15; i++) record = markWelcomed(record, d(i * 10));
    expect(record.welcomed).toHaveLength(12);
    expect(record.welcomed[0]).toBe(d(30));
    expect(markWelcomed(record, d(140)).welcomed).toEqual(record.welcomed);
  });
});

describe('come-back notes (Stage 55)', () => {
  it('plans two notes, 9 and 20 days after the open, at 12:30pm without a slot', () => {
    expect(COMEBACK_NOTE_DAYS).toEqual([9, 20]);
    expect(planComebackNotes({ today: d(0), slotStart: null, hasLogged: true })).toEqual([
      { id: comebackNoteId(d(9), 1), date: d(9), minutes: DEFAULT_REMINDER_MINUTES, n: 1 },
      { id: comebackNoteId(d(20), 2), date: d(20), minutes: DEFAULT_REMINDER_MINUTES, n: 2 },
    ]);
  });

  it('uses the first meal slot when there is one, and says nothing to someone who never logged', () => {
    expect(planComebackNotes({ today: d(0), slotStart: 8 * 60, hasLogged: true }).map((n) => n.minutes)).toEqual([480, 480]);
    expect(planComebackNotes({ today: d(0), slotStart: 8 * 60, hasLogged: false })).toEqual([]);
  });

  it('gives its notes reminder ids that lead with the date and match no other kind', () => {
    const id = comebackNoteId('2026-12-16', 1);
    expect(id).toBe(`${REMINDER_ID_PREFIX}2026-12-16-comeback-1`);
    expect(isComebackNoteId(id)).toBe(true);
    expect(isStreakSaverId(id)).toBe(false);
    expect(isComebackNoteId(`${REMINDER_ID_PREFIX}2026-12-16`)).toBe(false);
    expect(isComebackNoteId('someone-elses-comeback-1')).toBe(false);
  });
});
