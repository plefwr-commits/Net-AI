// "Test this for 7 days", inside "Why do I feel like this?". She has a guess (a
// short night, late coffee), tries one small change for a week, and her own
// check-ins say how those days felt next to the two weeks before.
//
// Kept honest on purpose:
//  - The day she asked isn't counted. People ask on a bad day, and most days
//    after a bad one are better with no change at all.
//  - With too few check-ins from before, a few normal days come first.
//  - A small rise isn't called more than that, and "no clear difference" is an
//    answer too.
//  - A week close to her period is held against that, and says so.
//
// A change only ever adds something or is kind (sleep, water, a walk, help).
// None is about eating less. What takes longer than a week (iron) or passes by
// itself (a period) isn't offered as a test. Pure; the phone works it out and
// sends none of it anywhere.

import { PERIOD_DAYS } from './cycle.ts';
import { addDays, daysBetween } from './days.ts';
import type { FeelDay, PatternKey } from './feel.ts';
import { STRONG_START_G } from './feel.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDay, type FeelGoodDim, type FeelLevel } from './feelGood.ts';
import { REMINDER_ID_PREFIX } from './reminders.ts';
import type { LocalDate } from './types.ts';
import { type ClueKey, CLUES, monthOn, type WhyInput } from './why.ts';

export const TEST_DAYS = 7;
/** Days before the test that it's held against. */
export const BEFORE_DAYS = 14;
/** Check-ins wanted on each side, and days it was done, before anything is said. */
export const NEED_DAYS = 4;

// ---------- the small changes

/** When a day's tick is about: last night, yesterday, or today. */
export type AskedAbout = 'lastNight' | 'yesterday' | 'today';

export const CHANGES = {
  bedEarly: 'lastNight',
  phoneAway: 'lastNight',
  coolRoom: 'lastNight',
  noAlcohol: 'lastNight',
  lastCoffee: 'yesterday',
  rest: 'today',
  steady: 'today',
  proteinFirst: 'today',
  smallMeals: 'today',
  sitDown: 'today',
  water: 'today',
  fiber: 'today',
  mild: 'today',
  breathe: 'today',
  walk: 'today',
  askHelp: 'today',
  decaf: 'today',
} as const satisfies Record<string, AskedAbout>;

export type ChangeKey = keyof typeof CHANGES;
export const CHANGE_KEYS = Object.keys(CHANGES) as ChangeKey[];
const isChange = (v: unknown): v is ChangeKey => (CHANGE_KEYS as readonly unknown[]).includes(v);

/** What a guess can be tested with, the best fit first. Empty when a week can't tell: iron builds over weeks, and a period passes by itself. */
export function changesFor(clue: ClueKey, dim: FeelGoodDim): readonly ChangeKey[] {
  const heart = dim === 'mood' || dim === 'calm';
  switch (clue) {
    case 'nights':
    case 'night':
      return dim === 'calm' ? ['bedEarly', 'phoneAway', 'breathe'] : ['bedEarly', 'phoneAway', 'rest'];
    case 'hot':
      return ['coolRoom', 'lastCoffee', 'mild'];
    case 'newborn':
      return heart ? ['askHelp', 'rest', 'breathe'] : ['rest', 'askHelp', 'steady'];
    case 'first':
    case 'second':
    case 'third':
    case 'either':
      if (dim === 'gut') return clue === 'first' ? ['smallMeals', 'sitDown'] : ['smallMeals', 'sitDown', 'fiber'];
      if (dim === 'sleep') return ['phoneAway', 'coolRoom', 'rest'];
      return heart ? ['rest', 'askHelp', 'breathe'] : ['rest', 'steady', 'bedEarly'];
    case 'stress':
      return dim === 'gut' ? ['sitDown', 'breathe'] : ['breathe', 'askHelp', 'phoneAway'];
    case 'dayBefore':
      return ['phoneAway', 'breathe'];
    case 'noFood':
    case 'longGap':
      return ['steady', 'proteinFirst'];
    case 'lateCaffeine':
      return ['lastCoffee'];
    case 'caffeine':
      return ['decaf', 'lastCoffee'];
    case 'alcohol':
      return ['noAlcohol'];
    case 'spicy':
      return ['mild'];
    case 'dose':
      return ['smallMeals', 'sitDown'];
    case 'water':
      return ['water'];
    case 'fiber':
      return ['fiber'];
    case 'heavy':
    case 'period':
    case 'before':
    case 'moved':
    case 'iron':
      return [];
  }
}

const FOR_FEELING: Record<FeelGoodDim, readonly ChangeKey[]> = {
  energy: ['bedEarly', 'proteinFirst', 'steady', 'walk'],
  mood: ['walk', 'askHelp', 'bedEarly', 'rest'],
  calm: ['breathe', 'phoneAway', 'walk', 'decaf'],
  gut: ['fiber', 'sitDown', 'water', 'mild'],
  sleep: ['phoneAway', 'bedEarly', 'lastCoffee', 'coolRoom'],
};

/** With no guess to start from: what often goes with that feeling. Walks are left to her doctor while she's expecting. */
export function changesForFeeling(dim: FeelGoodDim, expecting: boolean): readonly ChangeKey[] {
  return FOR_FEELING[dim].filter((c) => !(expecting && c === 'walk'));
}

/** A habit her good days already share, as a change to test. */
export const CHANGE_OF_PATTERN: Partial<Record<PatternKey, ChangeKey>> = {
  strong_start: 'proteinFirst',
  protein_days: 'proteinFirst',
  steady_meals: 'steady',
  fiber_up: 'fiber',
  move_daily: 'walk',
  good_sleep: 'bedEarly',
};

const STEADY = 3;

/** Whether what she logged already shows that she did it. False only means that the phone can't tell. */
export function loggedDid(change: ChangeKey, day: FeelDay | undefined, breathed: boolean): boolean {
  switch (change) {
    case 'steady':
      return day !== undefined && day.meals >= STEADY;
    case 'proteinFirst':
      return day !== undefined && day.firstMealG !== null && day.firstMealG >= STRONG_START_G;
    case 'fiber':
      return day !== undefined && day.fiberHit;
    case 'walk':
      return day !== undefined && day.workout;
    case 'breathe':
      return breathed;
    default:
      return false;
  }
}

// ---------- a test

export const TEST_VERDICTS = ['helped', 'maybe', 'same', 'worse', 'few'] as const;
export type TestVerdict = (typeof TEST_VERDICTS)[number];

export interface WeekTest {
  change: ChangeKey;
  dim: FeelGoodDim;
  /** Her guess, or null when she started from the feeling alone. */
  clue: ClueKey | null;
  /** The day she asked for it. */
  asked: LocalDate;
  /** The day she asked for 7 more, or null. */
  more: LocalDate | null;
  /** Her own ticks, over what the phone could tell. */
  did: Readonly<Record<LocalDate, boolean>>;
  /** One quiet note a day on the phone. */
  remind: boolean;
  /** Kept once she has seen it. */
  verdict: TestVerdict | null;
}

export const TESTS_KEPT = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: unknown): v is LocalDate => typeof v === 'string' && DAY.test(v);

/** A test read back from storage, or null when it isn't one. */
export function cleanTest(raw: unknown): WeekTest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const dim = FEEL_GOOD_DIMS.find((d) => d === r.dim);
  if (!isChange(r.change) || !dim || !isDay(r.asked)) return null;
  const did = r.did && typeof r.did === 'object' ? Object.fromEntries(Object.entries(r.did).filter(([date, v]) => isDay(date) && typeof v === 'boolean')) : {};
  return {
    change: r.change,
    dim,
    clue: CLUES.find((c) => c === r.clue) ?? null,
    asked: r.asked,
    more: isDay(r.more) ? r.more : null,
    did: did as Record<LocalDate, boolean>,
    remind: r.remind === true,
    verdict: TEST_VERDICTS.find((v) => v === r.verdict) ?? null,
  };
}

export interface TestInput {
  today: LocalDate;
  feels: readonly FeelGoodDay[];
  /** What each day had, from what she logged. */
  days: readonly FeelDay[];
  /** Days with a slow breath. */
  breaths: ReadonlySet<LocalDate>;
  /** Null while she doesn't follow her cycle. */
  cycle: WhyInput['cycle'];
}

const between = (from: LocalDate, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

/** The check-ins a test starting on `start` is held against. The day she asked isn't one of them. */
function normalDays(asked: LocalDate, start: LocalDate, feels: readonly FeelGoodDay[]): FeelGoodDay[] {
  const from = addDays(start, -BEFORE_DAYS);
  return feels.filter((d) => d.date >= from && d.date < start && d.date !== asked).sort((a, b) => a.date.localeCompare(b.date));
}

/** How many days ahead the first day is looked for, while the normal days come in. */
const WAIT_LOOK = 60;

/** The first of the 7 days: the day after she asked, or after the check-in that made enough normal days. Null while those are still coming. */
export function testStart(test: Pick<WeekTest, 'asked'>, input: Pick<TestInput, 'today' | 'feels'>): LocalDate | null {
  for (const start of between(addDays(test.asked, 1), WAIT_LOOK)) {
    if (start > addDays(input.today, 1)) return null;
    if (normalDays(test.asked, start, input.feels).length >= NEED_DAYS) return start;
  }
  return null;
}

/** Normal check-ins that would still be wanted first, if she asked today. */
export function normalNeeded(today: LocalDate, feels: readonly FeelGoodDay[]): number {
  return Math.max(0, NEED_DAYS - normalDays(today, addDays(today, 1), feels).length);
}

export interface TestDay {
  date: LocalDate;
  /** 1 to 7. */
  n: number;
  did: boolean;
  /** The phone could tell from what she logged, and she hasn't said otherwise. */
  logged: boolean;
  /** How it felt that day, or null without a check-in. */
  level: FeelLevel | null;
  when: 'past' | 'today' | 'ahead';
}

export interface TestNow {
  test: WeekTest;
  /** `normal`: a few normal days first. `soon`: starts tonight or tomorrow. `on`: day 1 to 7. `ready`: all 7 are behind her. */
  state: 'normal' | 'soon' | 'on' | 'ready';
  /** Normal check-ins still to come first. */
  need: number;
  /** 1 to 7 while it's on. */
  day: number;
  /** This week's 7 days (none while the normal days come first). */
  days: TestDay[];
  done: number;
  /** Which 7 days: the first, or the 7 more. */
  week: 1 | 2;
}

/** The first day of the week that's going now. */
function weekStartOf(test: WeekTest, input: Pick<TestInput, 'today' | 'feels'>): LocalDate | null {
  return test.more ? addDays(test.more, 1) : testStart(test, input);
}

export function testNow(test: WeekTest, input: TestInput): TestNow {
  const { today } = input;
  const start = weekStartOf(test, input);
  const week = test.more ? 2 : 1;
  if (start === null) {
    // Nothing to compare with yet: today's check-in counts, unless today is the day she asked.
    const have = normalDays(test.asked, addDays(today, 1), input.feels).length;
    return { test, state: 'normal', need: Math.max(1, NEED_DAYS - have), day: 0, days: [], done: 0, week };
  }
  const days = between(start, TEST_DAYS).map((date, i): TestDay => {
    const said = test.did[date];
    const logged = said === undefined && date <= today && loggedDid(test.change, input.days.find((d) => d.date === date), input.breaths.has(date));
    return {
      date,
      n: i + 1,
      did: said ?? logged,
      logged,
      level: input.feels.find((d) => d.date === date)?.[test.dim] ?? null,
      when: date < today ? 'past' : date === today ? 'today' : 'ahead',
    };
  });
  const state = today < start ? 'soon' : today > addDays(start, TEST_DAYS - 1) ? 'ready' : 'on';
  return { test, state, need: 0, day: days.find((d) => d.when === 'today')?.n ?? 0, days, done: days.filter((d) => d.did).length, week };
}

// ---------- the answer

export interface FeltDay {
  date: LocalDate;
  /** Its place on the chart, from 0. */
  at: number;
  level: FeelLevel;
}

export interface TestSide {
  /** How many days there were, checked in or not. */
  of: number;
  felt: FeltDay[];
  /** 1 to 5, in tenths, or null with no check-in. */
  average: number | null;
}

export interface TestResult {
  verdict: TestVerdict;
  /** For `few`: what there wasn't enough of. */
  short: 'felt' | 'done' | null;
  before: TestSide;
  during: TestSide;
  done: number;
  /** Something else that was clearly better on those days. */
  also: FeelGoodDim | null;
  /** Her period was closer on one side than on the other, so the two aren't quite alike. */
  month: 'during' | 'before' | null;
  /** Still low on at least half the days, before and during: one for a doctor. */
  still: boolean;
}

/** On the 1 to 5 scale: a change worth calling one, and one that's only a little. */
const CLEAR = 0.6;
const LITTLE = 0.4;
/** How far apart two sides must be for their own ups and downs not to explain it. */
const SURE = 1.6;
/** Days are never treated as steadier than this, so four equal days don't look like proof. */
const SPREAD_MIN = 0.6;
const MONTH_APART = 0.3;
const LOW = 2;

const mean = (xs: readonly number[]) => xs.reduce((n, x) => n + x, 0) / xs.length;

/** How much higher `b` is than `a`, and how many times bigger that is than their ups and downs allow for. */
function rise(a: readonly number[], b: readonly number[]): { by: number; size: number } {
  const [ma, mb] = [mean(a), mean(b)];
  const squares = a.reduce((n, x) => n + (x - ma) ** 2, 0) + b.reduce((n, x) => n + (x - mb) ** 2, 0);
  const spread = Math.max(SPREAD_MIN, Math.sqrt(squares / (a.length + b.length - 2)));
  return { by: mb - ma, size: (mb - ma) / (spread * Math.sqrt(1 / a.length + 1 / b.length)) };
}

const isClear = (r: { by: number; size: number }) => r.by >= CLEAR && r.size >= SURE;

/** Whether `now` is clearly higher than `before`, by the same rule a test's answer uses. */
export const clearRise = (before: readonly number[], now: readonly number[]): boolean => isClear(rise(before, now));

/** How the test's days felt next to the two weeks before it. */
export function testResult(test: WeekTest, input: TestInput): TestResult | null {
  const start = testStart(test, input);
  if (start === null) return null;
  const from = addDays(start, -BEFORE_DAYS);
  const beforeDates = between(from, BEFORE_DAYS).filter((d) => d !== test.asked);
  const duringDates = [...between(start, TEST_DAYS), ...(test.more ? between(addDays(test.more, 1), TEST_DAYS) : [])];
  const feelOn = (date: LocalDate) => input.feels.find((d) => d.date === date);
  const levels = (dates: readonly LocalDate[], dim: FeelGoodDim) => dates.flatMap((d) => feelOn(d)?.[dim] ?? []);
  const side = (dates: readonly LocalDate[]): TestSide => {
    const felt = dates.flatMap((date, at): FeltDay[] => {
      const day = feelOn(date);
      return day ? [{ date, at, level: day[test.dim] }] : [];
    });
    return { of: dates.length, felt, average: felt.length > 0 ? Math.round(mean(felt.map((f) => f.level)) * 10) / 10 : null };
  };
  const before = side(beforeDates);
  const during = side(duringDates);
  const done = duringDates.filter((d) => test.did[d] ?? loggedDid(test.change, input.days.find((x) => x.date === d), input.breaths.has(d))).length;

  const short = before.felt.length < NEED_DAYS || during.felt.length < NEED_DAYS ? 'felt' : done < NEED_DAYS ? 'done' : null;
  if (short) return { verdict: 'few', short, before, during, done, also: null, month: null, still: false };

  const main = rise(levels(beforeDates, test.dim), levels(duringDates, test.dim));
  const verdict: TestVerdict = isClear(main) ? 'helped' : main.by >= LITTLE ? 'maybe' : main.by <= -CLEAR && main.size <= -SURE ? 'worse' : 'same';
  const others = FEEL_GOOD_DIMS.filter((d) => d !== test.dim)
    .map((dim) => ({ dim, ...rise(levels(beforeDates, dim), levels(duringDates, dim)) }))
    .filter(isClear)
    .sort((a, b) => b.by - a.by);

  const { cycle } = input;
  const near = (dates: readonly LocalDate[]) => {
    const parts = cycle ? dates.map((d) => monthOn(d, cycle)).filter((p) => p !== null) : [];
    return parts.length >= NEED_DAYS ? parts.filter((p) => p !== 'other').length / parts.length : null;
  };
  const [nearBefore, nearDuring] = [near(before.felt.map((f) => f.date)), near(during.felt.map((f) => f.date))];
  const apart = nearBefore === null || nearDuring === null ? 0 : nearDuring - nearBefore;
  // It only matters when it could be hiding something, or be the reason for it.
  const better = verdict === 'helped' || verdict === 'maybe';
  const month = apart >= MONTH_APART && verdict !== 'helped' ? 'during' : apart <= -MONTH_APART && better ? 'before' : null;

  const lowShare = (s: TestSide) => s.felt.filter((f) => f.level <= LOW).length / s.felt.length;
  return { verdict, short: null, before, during, done, also: others[0]?.dim ?? null, month, still: verdict !== 'helped' && lowShare(before) >= 0.5 && lowShare(during) >= 0.5 };
}

/** Whether her period, or the week before it, is likely to fall in a test asked for today. */
export function periodInTheWay(today: LocalDate, cycle: WhyInput['cycle']): boolean {
  if (!cycle) return false;
  const close = between(addDays(today, 1), TEST_DAYS).filter((d) => {
    const n = daysBetween(cycle.now.nextStart, d);
    return n >= -TEST_DAYS && n < PERIOD_DAYS.usual;
  });
  return close.length >= NEED_DAYS - 1;
}

/** Whether "7 more days" makes sense: once, when a week couldn't settle it. */
export function canAddWeek(test: WeekTest, verdict: TestVerdict): boolean {
  return test.more === null && (verdict === 'maybe' || verdict === 'few');
}

/** The test going now: the newest that she hasn't seen the answer of. */
export function currentTest(tests: readonly WeekTest[]): WeekTest | null {
  return tests.find((t) => t.verdict === null) ?? null;
}

/** What she found the last time she tested this guess for this feeling. */
export function lastTestOf(tests: readonly WeekTest[], clue: ClueKey, dim: FeelGoodDim): WeekTest | null {
  return tests.find((t) => t.verdict !== null && t.verdict !== 'few' && t.dim === dim && t.clue === clue) ?? null;
}

// ---------- one quiet note a day

const NOTE_AT: Record<AskedAbout, number> = { lastNight: 20 * 60 + 30, yesterday: 13 * 60, today: 9 * 60 };
const NOTE_TAG = '-week';

/** The note's id says nothing about what it's for: it sits in the phone's own list of notes. */
export function testNoteId(date: LocalDate): string {
  return `${REMINDER_ID_PREFIX}${date}${NOTE_TAG}`;
}

export function isTestNoteId(id: string): boolean {
  return id.startsWith(REMINDER_ID_PREFIX) && id.endsWith(NOTE_TAG);
}

export interface TestNote {
  date: LocalDate;
  /** App-day minutes. */
  minutes: number;
  say: 'today' | 'tonight' | 'answer';
}

/** The notes still to come: in the morning for something to do that day, the evening before for something to do at night, and one the morning her answer is in. */
export function testNotes(now: TestNow, today: LocalDate, minutes: number): TestNote[] {
  if (!now.test.remind || (now.state !== 'soon' && now.state !== 'on')) return [];
  const about = CHANGES[now.test.change];
  const at = NOTE_AT[about];
  const daily = now.days
    .map((d): TestNote => ({ date: about === 'today' ? d.date : addDays(d.date, -1), minutes: at, say: about === 'lastNight' ? 'tonight' : 'today' }))
    .filter(({ date }) => date > today || (date === today && minutes < at));
  return [...daily, { date: addDays(now.days[0].date, TEST_DAYS), minutes: NOTE_AT.today, say: 'answer' }];
}
