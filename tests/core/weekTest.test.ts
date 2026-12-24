// "Test this for 7 days": when a test starts, what it's held against, and what may
// be said about it. The rules that keep it honest are the point: a bad day never
// counts as the "before", too few days say nothing, and a small rise stays small.

import { addDays } from '@core/days.ts';
import { type FeelDay, PATTERN_KEYS } from '@core/feel.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDay, type FeelLevel } from '@core/feelGood.ts';
import { cycleNow } from '@core/cycle.ts';
import {
  canAddWeek,
  CHANGE_KEYS,
  CHANGE_OF_PATTERN,
  CHANGES,
  changesFor,
  changesForFeeling,
  cleanTest,
  currentTest,
  isTestNoteId,
  lastTestOf,
  loggedDid,
  NEED_DAYS,
  normalNeeded,
  periodInTheWay,
  type TestInput,
  testNoteId,
  testNotes,
  testNow,
  testResult,
  testStart,
  type WeekTest,
} from '@core/weekTest.ts';
import { CLUES } from '@core/why.ts';

const TODAY = '2026-11-30';
const back = (n: number) => addDays(TODAY, -n);
const feel = (date: string, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date, sleep: 3, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${date}T15:00:00.000Z`, ...over });
const test = (over: Partial<WeekTest> = {}): WeekTest => ({ change: 'bedEarly', dim: 'energy', clue: 'night', asked: back(8), more: null, did: {}, remind: false, verdict: null, ...over });
const ticks = (...ago: number[]) => Object.fromEntries(ago.map((n) => [back(n), true]));
const ALL = ticks(1, 2, 3, 4, 5, 6, 7);
const input = (feels: FeelGoodDay[], over: Partial<TestInput> = {}): TestInput => ({ today: TODAY, feels, days: [], breaths: new Set(), cycle: null, ...over });
/** Energy on the 7 days that just ended (newest first), and on the days before the one she asked. */
const run = (during: number[], before: number[]): FeelGoodDay[] => [
  ...during.map((e, i) => feel(back(i + 1), { energy: e as FeelLevel })),
  ...before.map((e, i) => feel(back(i + 9), { energy: e as FeelLevel })),
];
const day = (over: Partial<FeelDay> = {}): FeelDay => ({ date: TODAY, meals: 0, firstMealG: null, proteinHit: false, fiberHit: false, plants: 0, workout: false, goodSleep: null, ...over });

describe('what a guess can be tested with', () => {
  it('offers one to three small changes, and none for what a week cannot tell', () => {
    for (const clue of CLUES) {
      for (const dim of FEEL_GOOD_DIMS) {
        const options = changesFor(clue, dim);
        expect(options.length).toBeLessThanOrEqual(3);
        expect(new Set(options).size).toBe(options.length);
        expect(options.length === 0).toBe(['heavy', 'period', 'before', 'moved', 'iron'].includes(clue));
      }
    }
  });

  it('has something for every feeling, and leaves walks to her doctor while she is expecting', () => {
    for (const dim of FEEL_GOOD_DIMS) {
      expect(changesForFeeling(dim, false).length).toBeGreaterThanOrEqual(3);
      expect(changesForFeeling(dim, true)).not.toContain('walk');
      expect(changesForFeeling(dim, true).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('uses every change somewhere', () => {
    const used = new Set([...CLUES.flatMap((c) => FEEL_GOOD_DIMS.flatMap((d) => [...changesFor(c, d)])), ...FEEL_GOOD_DIMS.flatMap((d) => [...changesForFeeling(d, false)])]);
    expect([...used].sort()).toEqual([...CHANGE_KEYS].sort());
    for (const key of PATTERN_KEYS) if (CHANGE_OF_PATTERN[key]) expect(CHANGE_KEYS).toContain(CHANGE_OF_PATTERN[key]);
  });

  it('ticks what her log already shows, and never guesses the rest', () => {
    expect(loggedDid('steady', day({ meals: 3 }), false)).toBe(true);
    expect(loggedDid('steady', day({ meals: 2 }), false)).toBe(false);
    expect(loggedDid('proteinFirst', day({ firstMealG: 25 }), false)).toBe(true);
    expect(loggedDid('proteinFirst', day({ firstMealG: 24 }), false)).toBe(false);
    expect(loggedDid('proteinFirst', undefined, false)).toBe(false);
    expect(loggedDid('fiber', day({ fiberHit: true }), false)).toBe(true);
    expect(loggedDid('walk', day({ workout: true }), false)).toBe(true);
    expect(loggedDid('breathe', undefined, true)).toBe(true);
    expect(loggedDid('bedEarly', day({ goodSleep: true }), true)).toBe(false);
  });
});

describe('when the 7 days start', () => {
  const before = [9, 10, 11, 12].map((n) => feel(back(n)));

  it('the day after she asked, with enough normal days behind her', () => {
    expect(testStart(test(), input(before))).toBe(back(7));
    expect(testNow(test({ asked: TODAY }), input([1, 2, 3, 4].map((n) => feel(back(n)))))).toMatchObject({ state: 'soon', need: 0, day: 0 });
  });

  it('never counts the day she asked: people ask on a bad day', () => {
    const three = [1, 2, 3].map((n) => feel(back(n)));
    expect(normalNeeded(TODAY, [feel(TODAY, { energy: 1 }), ...three])).toBe(1);
    expect(testNow(test({ asked: TODAY }), input([feel(TODAY, { energy: 1 }), ...three]))).toMatchObject({ state: 'normal', need: 1, days: [] });
  });

  it('waits for four normal days first, and then starts by itself', () => {
    const asked = test({ asked: back(4) });
    expect(testNow(asked, input([]))).toMatchObject({ state: 'normal', need: 4 });
    expect(testNow(asked, input([1, 2, 3].map((n) => feel(back(n)))))).toMatchObject({ state: 'normal', need: 1 });
    // Today's makes four: it starts tomorrow.
    expect(testNow(asked, input([0, 1, 2, 3].map((n) => feel(back(n)))))).toMatchObject({ state: 'soon' });
    expect(testStart(asked, input([0, 1, 2, 3].map((n) => feel(back(n)))))).toBe(addDays(TODAY, 1));
    expect(normalNeeded(TODAY, [])).toBe(NEED_DAYS);
  });

  it('counts the days, and is ready the morning after the seventh', () => {
    expect(testNow(test({ asked: back(3) }), input([4, 5, 6, 7].map((n) => feel(back(n)))))).toMatchObject({ state: 'on', day: 3, week: 1 });
    expect(testNow(test({ asked: back(7) }), input([8, 9, 10, 11].map((n) => feel(back(n)))))).toMatchObject({ state: 'on', day: 7 });
    expect(testNow(test({ asked: back(8) }), input(before))).toMatchObject({ state: 'ready', day: 0 });
  });

  it('has her own tick over what the phone could tell', () => {
    const steady = test({ change: 'steady', asked: back(3), did: { [back(1)]: false } });
    const days = [0, 1, 2].map((n) => day({ date: back(n), meals: 3 }));
    const now = testNow(steady, input([4, 5, 6, 7].map((n) => feel(back(n))), { days }));
    expect(now.days.map((d) => [d.did, d.logged])).toEqual([[true, true], [false, false], [true, true], [false, false], [false, false], [false, false], [false, false]]);
    expect(now.done).toBe(2);
  });
});

describe('what the days say', () => {
  const said = (during: number[], before: number[], over: Partial<WeekTest> = {}, more: Partial<TestInput> = {}) => testResult(test({ did: ALL, ...over }), input(run(during, before), more));

  it('says it helped only for a clear rise', () => {
    expect(said([4, 4, 5, 3, 4, 4, 4], [2, 3, 2, 4, 2, 2, 3, 3, 2])).toMatchObject({ verdict: 'helped', short: null, done: 7, still: false });
    expect(said([4, 3, 4, 3, 4, 3, 4], [3, 2, 4, 3, 3, 2, 4, 3])?.verdict).toBe('maybe');
    expect(said([3, 4, 3, 3, 4, 3, 2], [3, 3, 4, 3, 2, 4, 3, 3])?.verdict).toBe('same');
    expect(said([2, 2, 1, 2, 2, 3, 2], [4, 3, 4, 4, 3, 4, 4, 3])?.verdict).toBe('worse');
  });

  it('does not take four equal days for proof, nor a rise from days that jump up and down', () => {
    expect(said([4, 4, 4, 4], [3.4, 3.4, 3.4, 3.4])?.verdict).toBe('maybe');
    expect(said([5, 1, 5, 5, 1, 5, 4], [1, 5, 1, 5, 1, 5, 4, 1])?.verdict).not.toBe('helped');
  });

  it('leaves the day she asked out of the days before', () => {
    const bad = feel(back(8), { energy: 1 });
    const result = testResult(test({ did: ALL }), input([...run([3, 3, 3, 3, 3, 3, 3], [3, 3, 3, 3, 3]), bad]));
    expect(result?.before).toMatchObject({ of: 13, average: 3 });
    expect(result?.before.felt).toHaveLength(5);
    expect(result?.verdict).toBe('same');
  });

  it('says it is too soon with too few check-ins, or when it did not fit into her days', () => {
    expect(said([4, 4, 4], [2, 2, 2, 2, 2])).toMatchObject({ verdict: 'few', short: 'felt', also: null, month: null, still: false });
    expect(said([4, 4, 4, 4, 4], [2, 2, 2, 2, 2], { did: ticks(1, 2, 3) })).toMatchObject({ verdict: 'few', short: 'done', done: 3 });
    expect(testResult(test(), input([]))).toBeNull();
  });

  it('puts both weeks together after 7 more days', () => {
    const more = test({ asked: back(16), more: back(8), did: { ...ALL, ...ticks(9, 10, 11, 12, 13, 14, 15) } });
    const feels = Array.from({ length: 30 }, (_, i) => feel(back(i + 1), { energy: i < 15 ? 4 : 2 }));
    const now = testNow(more, input(feels));
    expect(now).toMatchObject({ state: 'ready', week: 2 });
    expect(testResult(more, input(feels))).toMatchObject({ verdict: 'helped', during: { of: 14 }, done: 14 });
    expect(canAddWeek(test(), 'maybe')).toBe(true);
    expect(canAddWeek(test(), 'few')).toBe(true);
    expect(canAddWeek(test(), 'helped')).toBe(false);
    expect(canAddWeek(more, 'maybe')).toBe(false);
  });

  it('names one other thing that was clearly better', () => {
    const feels = run([3, 3, 3, 3, 3, 3, 3], [3, 3, 3, 3, 3, 3]).map((d) => (d.date >= back(7) ? { ...d, sleep: 5 as const, mood: 4 as const } : { ...d, sleep: 2 as const }));
    expect(testResult(test({ did: ALL }), input(feels))).toMatchObject({ verdict: 'same', also: 'sleep' });
  });

  it('says so when half her days are still low, before and during', () => {
    expect(said([2, 2, 1, 2, 3, 2, 2], [2, 2, 3, 2, 1, 2, 2])?.still).toBe(true);
    expect(said([4, 4, 5, 4, 4, 4, 4], [2, 2, 3, 2, 1, 2, 2])?.still).toBe(false);
  });

  it('says when her period was closer on one side', () => {
    const cycle = (...starts: string[]) => {
      const now = cycleNow({ today: TODAY, starts, cycleDays: 28, periodDays: 5 });
      return now ? { now, cycleDays: 28, periodDays: 5, starts, symptoms: [] } : null;
    };
    const during = cycle(back(4), back(32));
    expect(said([3, 3, 3, 3, 3, 3, 3], [3, 3, 3, 3, 3, 3], {}, { cycle: during })?.month).toBe('during');
    // It can't be hiding anything when the days were clearly better anyway.
    expect(said([5, 5, 5, 5, 5, 5, 5], [2, 2, 2, 2, 2, 2], {}, { cycle: during })?.month).toBeNull();
    const before = cycle(back(14), back(42));
    expect(said([5, 5, 5, 5, 5, 5, 5], [2, 2, 2, 2, 2, 2], {}, { cycle: before })?.month).toBe('before');
  });

  it('says beforehand when her period is likely to fall in it', () => {
    const at = (start: number) => {
      const now = cycleNow({ today: TODAY, starts: [back(start)], cycleDays: 28, periodDays: 5 });
      return now ? { now, cycleDays: 28, periodDays: 5, starts: [back(start)], symptoms: [] } : null;
    };
    expect(periodInTheWay(TODAY, null)).toBe(false);
    expect(periodInTheWay(TODAY, at(5))).toBe(false);
    expect(periodInTheWay(TODAY, at(24))).toBe(true);
    // Long past her usual length, nobody can say, so nothing is said.
    expect(periodInTheWay(TODAY, at(80))).toBe(false);
  });
});

describe('what the phone keeps', () => {
  it('reads a test back, and drops what is not one', () => {
    const kept = test({ did: { [back(1)]: true }, remind: true, verdict: 'helped' });
    expect(cleanTest(JSON.parse(JSON.stringify(kept)))).toEqual(kept);
    expect(cleanTest({ ...kept, did: { nope: true, [back(2)]: 'yes', [back(3)]: false }, clue: 'made up', verdict: 'amazing', more: 7 })).toEqual({ ...kept, did: { [back(3)]: false }, clue: null, verdict: null });
    for (const bad of [null, 'x', {}, { ...kept, change: 'fasting' }, { ...kept, dim: 'weight' }, { ...kept, asked: 'today' }]) expect(cleanTest(bad)).toBeNull();
  });

  it('knows the one going now, and the last answer for a guess', () => {
    const now = test({ asked: back(1) });
    const old = test({ asked: back(30), verdict: 'same' });
    const few = test({ asked: back(20), verdict: 'few' });
    expect(currentTest([now, few, old])).toBe(now);
    expect(currentTest([old])).toBeNull();
    expect(lastTestOf([now, few, old], 'night', 'energy')).toBe(old);
    expect(lastTestOf([now, few, old], 'night', 'mood')).toBeNull();
  });
});

describe('the daily note', () => {
  const feels = [4, 5, 6, 7].map((n) => feel(back(n)));
  const notes = (over: Partial<WeekTest>, minutes = 5 * 60) => testNotes(testNow(test({ asked: back(3), remind: true, ...over }), input(feels)), TODAY, minutes);

  it('comes only when asked for: that morning, or the evening before for something at night', () => {
    expect(notes({ remind: false })).toEqual([]);
    expect(CHANGES.water).toBe('today');
    expect(notes({ change: 'water' }).map((n) => [n.date, n.say])).toEqual([[TODAY, 'today'], [addDays(TODAY, 1), 'today'], [addDays(TODAY, 2), 'today'], [addDays(TODAY, 3), 'today'], [addDays(TODAY, 4), 'today'], [addDays(TODAY, 5), 'answer']]);
    expect(notes({}).map((n) => [n.date, n.say])).toEqual([[TODAY, 'tonight'], [addDays(TODAY, 1), 'tonight'], [addDays(TODAY, 2), 'tonight'], [addDays(TODAY, 3), 'tonight'], [addDays(TODAY, 5), 'answer']]);
    // Nine in the morning has gone by.
    expect(notes({ change: 'water' }, 10 * 60)[0].date).toBe(addDays(TODAY, 1));
  });

  it('has an id that says nothing about what it is', () => {
    expect(isTestNoteId(testNoteId(TODAY))).toBe(true);
    expect(testNoteId(TODAY)).not.toMatch(/test|feel|why|change/i);
    expect(isTestNoteId('something-week')).toBe(false);
  });
});
