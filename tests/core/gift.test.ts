import { addDays } from '@core/days.ts';
import {
  canSwap, cleanGifts, EMPTY_GIFTS, GIFT_THINGS, type GiftDay, giftPool, type GiftRecord, giftStep, type GiftThing, giftView, nextThing, openGift, pickThing, settle, swapThing,
} from '@core/gift.ts';
import type { MealRecord } from '@core/meals.ts';

const TODAY = '2026-11-30';
const TZ = 'America/Chicago';
let n = 0;
/** A meal at an hour in Chicago. */
const at = (hour: number, protein = 20, over: Partial<MealRecord> = {}): MealRecord => ({
  id: `m${++n}`, foodName: 'Meal', portion: '1', servings: 1, caloriesPerServing: 400, proteinGPerServing: protein, proteinGAtLog: protein,
  isEstimate: true, source: 'search', swapId: null, swapOption: null, countsAsSwap: false,
  loggedAt: new Date(Date.UTC(2026, 10, 30, hour + 6)).toISOString(), timezone: TZ, ...over,
});
const day = (over: Partial<GiftDay> = {}): GiftDay => ({
  date: TODAY, minutes: 9 * 60, meals: [], workouts: 0, proteinTargetG: 112, timeZone: TZ, newPlants: 0, glasses: 0,
  dinnerSet: false, easyBody: false, smallAppetite: false, hardDay: false, ...over,
});
const doing = (thing: GiftThing): GiftRecord => ({ ...EMPTY_GIFTS, today: { date: TODAY, thing } });

describe("today's gift (Rewards)", () => {
  it('measures each thing in its own way', () => {
    const step = (thing: GiftThing, over: Partial<GiftDay>) => {
      const { current, need, done } = giftStep(thing, day(over));
      return [current, need, done];
    };
    expect(step('two_meals', { meals: [at(8)] })).toEqual([1, 2, false]);
    expect(step('three_meals', { meals: [at(8), at(12), at(18)] })).toEqual([3, 3, true]);
    expect(step('log_early', { meals: [at(12)] })).toEqual([0, 1, false]);
    expect(step('log_early', { meals: [at(10)] })).toEqual([1, 1, true]);
    expect(step('protein_target', { meals: [at(8, 60), at(12, 30)] })).toEqual([90, 112, false]);
    expect(step('protein_half_by_2', { meals: [at(8, 40), at(15, 60)] })).toEqual([40, 56, false]);
    expect(step('protein_30_meal', { meals: [at(8, 12), at(12, 31)] })).toEqual([31, 30, true]);
    expect(step('water', { glasses: 3 })).toEqual([3, 4, false]);
    expect(step('plant', { newPlants: 2 })).toEqual([2, 1, true]);
    expect(step('swap', { meals: [at(8, 20, { countsAsSwap: true })] })).toEqual([1, 1, true]);
    expect(step('idea', { meals: [at(8, 20, { source: 'idea' })] })).toEqual([1, 1, true]);
    expect(step('workout', { workouts: 1 })).toEqual([1, 1, true]);
    expect(step('dinner', { dinnerSet: true })).toEqual([1, 1, true]);
    expect(giftStep('protein_target', day({ meals: [at(8, 200)] })).progress).toBe(1);
  });

  it('only ever asks for what can still be done today', () => {
    for (let minutes = 2 * 60; minutes < 26 * 60; minutes += 30) {
      const pool = giftPool(day({ minutes }));
      expect(pool.length).toBeGreaterThan(0);
      if (minutes >= 10 * 60) expect(pool).not.toContain('log_early');
      if (minutes >= 11 * 60) expect(pool).not.toContain('protein_half_by_2');
      if (minutes >= 13 * 60) expect(pool).not.toContain('three_meals');
      if (minutes >= 19 * 60) expect(pool).not.toContain('workout');
    }
    // The end of the day: one meal is always possible.
    expect(giftPool(day({ minutes: 25 * 60 }))).toEqual(['log_meal']);
    // What's done already isn't asked for.
    expect(giftPool(day({ newPlants: 1, glasses: 6 })).filter((t) => t === 'plant' || t === 'water')).toEqual([]);
  });

  it('suits the person: no workout while expecting or resting, no big meals with a small appetite, only small things on a hard day', () => {
    expect(giftPool(day({ easyBody: true }))).not.toContain('workout');
    for (const big of ['three_meals', 'protein_30_meal']) expect(giftPool(day({ smallAppetite: true }))).not.toContain(big);
    expect(giftPool(day({ dinnerSet: null }))).not.toContain('dinner');
    const hard = giftPool(day({ hardDay: true }));
    expect(hard).toEqual(['two_meals', 'plant', 'water', 'log_early', 'dinner']);
    expect(giftPool(day(), { first: true })).toEqual(hard);
  });

  it('changes from day to day, and never asks for something from the last days when there is another', () => {
    let record: GiftRecord = EMPTY_GIFTS;
    const asked: GiftThing[] = [];
    for (let i = 0; i < 60; i++) {
      const date = addDays('2026-12-01', i);
      record = settle(record, day({ date }));
      const { thing } = record.today!;
      expect(asked.slice(-6)).not.toContain(thing);
      asked.push(thing);
      record = openGift({ ...record, waiting: [record.today!] }, 'egg');
    }
    // Over two months, everything there is comes up.
    expect([...new Set(asked)].sort()).toEqual([...giftPool(day())].sort());
    // A run of hard days has five small things to ask: the one from longest ago comes back.
    expect(pickThing(day({ hardDay: true }), { lately: ['water', 'plant', 'dinner', 'two_meals', 'log_early'] })).toBe('log_early');
  });

  it('keeps the same thing all day, and picks another only when it can no longer be done', () => {
    const morning = settle(EMPTY_GIFTS, day({ minutes: 7 * 60 }));
    expect(settle(morning, day({ minutes: 9 * 60 }))).toBe(morning);
    const early = doing('log_early');
    expect(settle(early, day({ minutes: 10 * 60 + 30 }))).toBe(early);
    expect(settle(early, day({ minutes: 11 * 60 })).today?.thing).not.toBe('log_early');
    // Already done, so noon doesn't take it away.
    expect(settle(early, day({ minutes: 12 * 60, meals: [at(9)] })).waiting).toEqual([{ date: TODAY, thing: 'log_early' }]);
    // The day turned out hard, or a rest day: something gentler.
    expect(settle(doing('workout'), day({ easyBody: true })).today?.thing).not.toBe('workout');
    expect(giftPool(day({ hardDay: true }), { first: true })).toContain(settle(doing('protein_target'), day({ hardDay: true })).today?.thing);
  });

  it('puts an earned gift with the waiting ones, where it stays until it is opened', () => {
    const earned = settle(doing('two_meals'), day({ meals: [at(8), at(12)] }));
    expect(giftView(earned, day())).toEqual({ state: 'ready', gift: { date: TODAY, thing: 'two_meals' }, more: 0 });
    // A meal taken off again doesn't take the gift back.
    expect(settle(earned, day({ meals: [] }))).toBe(earned);
    // The next day asks for something new, and yesterday's gift still waits.
    const next = settle(earned, day({ date: '2026-12-01' }));
    expect(next.waiting).toHaveLength(1);
    expect(giftView(next, day({ date: '2026-12-01' }))?.state).toBe('ready');
    const opened = openGift(next, 'salmon');
    expect(opened.opened).toEqual([{ date: TODAY, thing: 'two_meals', card: 'salmon' }]);
    expect(giftView(opened, day({ date: '2026-12-01' }))?.state).toBe('todo');
    // One gift a day: once today's is open, that's it until tomorrow.
    const done = openGift(earned, 'salmon');
    expect(giftView(done, day())).toEqual({ state: 'opened', gift: { date: TODAY, thing: 'two_meals', card: 'salmon' } });
    expect(settle(done, day({ meals: [at(8), at(12), at(18)] }))).toBe(done);
    expect(openGift(EMPTY_GIFTS, 'egg')).toBe(EMPTY_GIFTS);
  });

  it('asks for something else, round and round, and stops when there is nothing else', () => {
    const seen = new Set<GiftThing>();
    let record = settle({ ...EMPTY_GIFTS, opened: [{ date: '2026-11-20', thing: 'plant', card: 'egg' }] }, day());
    for (let i = 0; i < giftPool(day()).length; i++) {
      seen.add(record.today!.thing);
      expect(canSwap(record, day())).toBe(true);
      record = swapThing(record, day());
    }
    expect([...seen].sort()).toEqual([...giftPool(day())].sort());
    expect(nextThing('log_meal', day({ minutes: 25 * 60 }))).toBe('log_meal');
    expect(canSwap(doing('log_meal'), day({ minutes: 25 * 60 }))).toBe(false);
    expect(pickThing(day({ minutes: 25 * 60 }))).toBe('log_meal');
    // Earned: too late to change it.
    const earned = settle(doing('two_meals'), day({ meals: [at(8), at(12)] }));
    expect(swapThing(earned, day())).toBe(earned);
  });

  it('never asks anyone to eat less, or for a number on a scale', () => {
    expect(GIFT_THINGS.join(' ')).not.toMatch(/less|under|max|calorie|weight|fast/);
  });

  it('reads back whatever the phone has', () => {
    expect(cleanGifts(null)).toEqual(EMPTY_GIFTS);
    expect(cleanGifts('x')).toEqual(EMPTY_GIFTS);
    expect(cleanGifts({ today: { date: 'nope', thing: 'water' }, waiting: 4, opened: [null, { date: TODAY, thing: 'water', card: 'gold bar' }] })).toEqual(EMPTY_GIFTS);
    expect(
      cleanGifts({
        today: { date: TODAY, thing: 'water', extra: 1 },
        waiting: [{ date: '2026-11-29', thing: 'plant' }, { date: '2026-11-28', thing: 'plant' }, { date: '2026-11-27', thing: 'plant' }],
        // The same day twice: open wins over waiting, and one card a day.
        opened: [{ date: '2026-11-27', thing: 'plant', card: 'egg' }, { date: '2026-11-28', thing: 'swap', card: 'tea' }, { date: '2026-11-28', thing: 'swap', card: 'beef' }],
      }),
    ).toEqual({
      today: { date: TODAY, thing: 'water' },
      waiting: [{ date: '2026-11-29', thing: 'plant' }],
      opened: [{ date: '2026-11-28', thing: 'swap', card: 'tea' }, { date: '2026-11-27', thing: 'plant', card: 'egg' }],
    });
    const many = Array.from({ length: 12 }, (_, i) => ({ date: `2026-11-${10 + i}`, thing: 'water' }));
    expect(cleanGifts({ waiting: many }).waiting.map((g) => g.date)).toEqual(many.slice(-7).map((g) => g.date));
  });
});
