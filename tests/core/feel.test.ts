import { addDays } from '@core/days.ts';
import {
  cleanFeelCheck,
  cleanLabOutcome,
  dayFeel,
  didLab,
  type FeelCheck,
  type FeelDay,
  feelPatterns,
  feelSlot,
  type FeelSlot,
  feltDayCount,
  LAB_DAYS,
  LAB_KEYS,
  labEnd,
  labOutcome,
  labProgress,
  labResult,
  type LabRun,
  suggestLab,
  withFeelCheck,
} from '@core/feel.ts';
import type { LocalDate } from '@core/types.ts';

const day = (date: LocalDate, extra: Partial<FeelDay> = {}): FeelDay => ({
  date,
  meals: 2,
  firstMealG: 10,
  proteinHit: false,
  fiberHit: false,
  plants: 1,
  workout: false,
  goodSleep: null,
  ...extra,
});
const check = (date: LocalDate, energy: number, mood = 3, gut = 3, slot: FeelSlot = 'morning', at = `${date}T15:00:00.000Z`): FeelCheck => ({
  date,
  slot,
  energy,
  mood,
  gut,
  at,
});
const range = (from: LocalDate, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe('feel checks', () => {
  it('splits the app day into three slots (the day starts at 2am)', () => {
    expect(feelSlot(0)).toBe('morning');
    expect(feelSlot(10 * 60 + 59)).toBe('morning');
    expect(feelSlot(11 * 60)).toBe('afternoon');
    expect(feelSlot(16 * 60 + 59)).toBe('afternoon');
    expect(feelSlot(17 * 60)).toBe('evening');
    // 1am belongs to the day before, still the evening.
    expect(feelSlot(25 * 60)).toBe('evening');
  });

  it('reads back only real checks, 1 to 5 for each feeling', () => {
    const good = { date: '2026-12-09', slot: 'afternoon', energy: 4, mood: 5, gut: 1, at: '2026-12-09T20:00:00.000Z' };
    expect(cleanFeelCheck(good)).toEqual(good);
    expect(cleanFeelCheck({ ...good, at: undefined })?.at).toBe('2026-12-09T12:00:00.000Z');
    expect(cleanFeelCheck({ ...good, energy: 6 })).toBeNull();
    expect(cleanFeelCheck({ ...good, mood: 0 })).toBeNull();
    expect(cleanFeelCheck({ ...good, gut: 2.5 })).toBeNull();
    expect(cleanFeelCheck({ ...good, slot: 'night' })).toBeNull();
    expect(cleanFeelCheck({ ...good, date: 'Tuesday' })).toBeNull();
    expect(cleanFeelCheck('nope')).toBeNull();
    expect(cleanFeelCheck(null)).toBeNull();
  });

  it('keeps one check a slot, newest first, and drops old ones', () => {
    let checks: FeelCheck[] = [];
    checks = withFeelCheck(checks, check('2026-12-01', 2), '2026-11-01');
    checks = withFeelCheck(checks, check('2026-12-02', 3, 3, 3, 'morning', '2026-12-02T14:00:00.000Z'), '2026-11-01');
    checks = withFeelCheck(checks, check('2026-12-02', 4, 3, 3, 'evening', '2026-12-03T01:00:00.000Z'), '2026-11-01');
    // A second morning check on the 2nd replaces the first.
    checks = withFeelCheck(checks, check('2026-12-02', 5, 3, 3, 'morning', '2026-12-02T15:00:00.000Z'), '2026-11-01');
    expect(checks.map((c) => `${c.date} ${c.slot} ${c.energy}`)).toEqual(['2026-12-02 evening 4', '2026-12-02 morning 5', '2026-12-01 morning 2']);
    expect(withFeelCheck(checks, check('2026-12-03', 3), '2026-12-02').map((c) => c.date)).toEqual(['2026-12-03', '2026-12-02', '2026-12-02']);
  });

  it("averages a day's checks for each feeling", () => {
    const checks = [check('2026-12-02', 2, 4, 5, 'morning'), check('2026-12-02', 5, 3, 2, 'evening'), check('2026-12-01', 1)];
    expect(dayFeel(checks, '2026-12-02')).toEqual({ energy: 3.5, mood: 3.5, gut: 3.5 });
    expect(dayFeel(checks, '2026-12-03')).toBeNull();
    expect(feltDayCount(checks, '2026-12-01', '2026-12-02')).toBe(2);
    expect(feltDayCount(checks, '2026-12-02', '2026-12-09')).toBe(1);
  });
});

describe('lab habits', () => {
  it('only ever add something: protein, fiber, plants, a workout, regular meals', () => {
    expect(LAB_KEYS).toEqual(['strong_start', 'fiber_up', 'five_plants', 'protein_days', 'move_daily', 'steady_meals']);
    const d = '2026-12-02';
    expect(didLab('strong_start', day(d, { firstMealG: 25 }))).toBe(true);
    expect(didLab('strong_start', day(d, { firstMealG: 24 }))).toBe(false);
    expect(didLab('strong_start', day(d, { meals: 0, firstMealG: null }))).toBe(false);
    expect(didLab('fiber_up', day(d, { fiberHit: true }))).toBe(true);
    expect(didLab('five_plants', day(d, { plants: 5 }))).toBe(true);
    expect(didLab('five_plants', day(d, { plants: 4 }))).toBe(false);
    expect(didLab('protein_days', day(d, { proteinHit: true }))).toBe(true);
    expect(didLab('move_daily', day(d, { workout: true }))).toBe(true);
    expect(didLab('steady_meals', day(d, { meals: 3 }))).toBe(true);
    expect(didLab('steady_meals', day(d, { meals: 2 }))).toBe(false);
  });
});

describe('a 7-day lab experiment', () => {
  const run: LabRun = { key: 'strong_start', start: '2026-12-03', seen: false };

  it('runs 7 days and shows which ones did the habit and had a feel check', () => {
    expect(labEnd(run)).toBe('2026-12-09');
    const days = [day('2026-12-03', { firstMealG: 30 }), day('2026-12-04', { firstMealG: 12 }), day('2026-12-05', { firstMealG: 40 })];
    const checks = [check('2026-12-03', 4), check('2026-12-05', 4), check('2026-12-07', 3)];
    const p = labProgress(run, '2026-12-05', days, checks);
    expect(p.dayNumber).toBe(3);
    expect(p.finished).toBe(false);
    expect(p.days.map((d) => d.did)).toEqual([true, false, true, null, null, null, null]);
    expect(p.days.map((d) => d.today)).toEqual([false, false, true, false, false, false, false]);
    expect(p.doneDays).toBe(2);
    // A check dated in the future doesn't count yet.
    expect(p.feltDays).toBe(2);
    const done = labProgress(run, '2026-12-10', days, checks);
    expect(done.finished).toBe(true);
    expect(done.dayNumber).toBe(LAB_DAYS + 1);
  });

  it('is a keeper when a feeling rose and none dropped, against the two weeks before', () => {
    const before = range('2026-11-19', 14);
    const during = range('2026-12-03', 7);
    const days = [...before.map((d) => day(d)), ...during.map((d) => day(d, { firstMealG: 32 }))];
    const checks = [...before.map((d) => check(d, 2, 3, 3)), ...during.map((d) => check(d, 4, 3, 3))];
    const r = labResult(run, days, checks);
    expect(r.against).toBe('before');
    expect(r.doneDays).toBe(7);
    expect(r.dims.energy).toEqual({ before: 2, during: 4, change: 2 });
    expect(r.dims.mood.change).toBe(0);
    expect(r.verdict).toBe('keeper');
    expect(r.best).toBe('energy');
    expect(labOutcome(r)).toEqual({ verdict: 'keeper', best: 'energy', change: 2 });
  });

  it('is mixed when one feeling rose and another dropped, flat when nothing moved', () => {
    const before = range('2026-11-26', 7);
    const during = range('2026-12-03', 7);
    const days = [...before.map((d) => day(d)), ...during.map((d) => day(d, { firstMealG: 32 }))];
    const mixed = labResult(run, days, [...before.map((d) => check(d, 2, 4, 3)), ...during.map((d) => check(d, 4, 3, 3))]);
    expect(mixed.verdict).toBe('mixed');
    expect(mixed.best).toBe('energy');
    const flat = labResult(run, days, [...before.map((d) => check(d, 3, 3, 3)), ...during.map((d) => check(d, 3, 3, 3))]);
    expect(flat.verdict).toBe('flat');
    expect(flat.best).toBeNull();
    expect(labOutcome(flat)).toEqual({ verdict: 'flat', best: null, change: null });
  });

  it("compares with the experiment's own off days when there were too few checks before", () => {
    const during = range('2026-12-03', 7);
    const days = during.map((d, i) => day(d, { firstMealG: i % 2 === 0 ? 30 : 5 }));
    const checks = during.map((d, i) => check(d, 3, 3, i % 2 === 0 ? 5 : 3));
    const r = labResult(run, days, checks);
    expect(r.against).toBe('off_days');
    expect(r.doneDays).toBe(4);
    expect(r.dims.gut).toEqual({ before: 3, during: 5, change: 2 });
    expect(r.verdict).toBe('keeper');
    expect(r.best).toBe('gut');
  });

  it('is too thin to call without at least 2 checked days on each side', () => {
    const during = range('2026-12-03', 7);
    const days = during.map((d) => day(d, { firstMealG: 30 }));
    const one = labResult(run, days, [check('2026-12-03', 5), check('2026-11-30', 1), check('2026-11-29', 1)]);
    expect(one.verdict).toBe('thin');
    expect(one.against).toBeNull();
    expect(one.dims.energy.change).toBeNull();
    const none = labResult(run, [], []);
    expect(none.verdict).toBe('thin');
    expect(none.doneDays).toBe(0);
  });

  it('reads back a stored outcome safely', () => {
    expect(cleanLabOutcome({ verdict: 'keeper', best: 'mood', change: 1.26 })).toEqual({ verdict: 'keeper', best: 'mood', change: 1.3 });
    expect(cleanLabOutcome({ verdict: 'keeper', best: 'mood', change: 99 })?.change).toBe(4);
    expect(cleanLabOutcome({ verdict: 'flat', best: 'weight', change: 2 })).toEqual({ verdict: 'flat', best: null, change: null });
    expect(cleanLabOutcome({ verdict: 'great' })).toBeUndefined();
    expect(cleanLabOutcome(null)).toBeUndefined();
  });
});

describe('feel patterns', () => {
  const dates = range('2026-11-20', 10);

  it('finds habits that went with feeling better, one feeling each, best first', () => {
    const days = dates.map((d, i) => day(d, { workout: i < 5, goodSleep: i % 2 === 0, plants: 6 }));
    const checks = dates.map((d, i) => check(d, i < 5 ? 4 : 2, 3, i < 5 ? 4 : 3));
    const patterns = feelPatterns(days, checks);
    expect(patterns[0]).toEqual({ key: 'move_daily', dim: 'energy', withAvg: 4, withoutAvg: 2, diff: 2, withDays: 5, withoutDays: 5 });
    // Every day had five plants: nothing to compare against.
    expect(patterns.find((p) => p.key === 'five_plants')).toBeUndefined();
    expect(patterns.every((p) => p.diff >= 0.5)).toBe(true);
  });

  it('never shows a habit that went with feeling worse, or one with too few days', () => {
    const days = dates.map((d, i) => day(d, { workout: i < 5 }));
    const worse = dates.map((d, i) => check(d, i < 5 ? 2 : 4));
    expect(feelPatterns(days, worse).find((p) => p.key === 'move_daily')).toBeUndefined();
    const twoDays = dates.map((d, i) => day(d, { workout: i < 2 }));
    const better = dates.map((d, i) => check(d, i < 2 ? 5 : 2));
    expect(feelPatterns(twoDays, better)).toEqual([]);
    // Days without a feel check don't count.
    expect(feelPatterns(days, [])).toEqual([]);
  });

  it('counts sleep only on days with a morning check-in', () => {
    const days = dates.map((d, i) => day(d, { goodSleep: i < 3 ? true : i < 6 ? false : null }));
    const checks = dates.map((d, i) => check(d, 3, i < 3 ? 5 : 3));
    const sleep = feelPatterns(days, checks).find((p) => p.key === 'good_sleep');
    expect(sleep).toMatchObject({ dim: 'mood', withDays: 3, withoutDays: 3, diff: 2 });
  });

  it('suggests testing a pattern for real, else the habit done least lately, never the one just run', () => {
    const today: LocalDate = '2026-12-09';
    const recent = range('2026-11-26', 14).map((d) => day(d, { firstMealG: 30, proteinHit: true, fiberHit: true, plants: 6, workout: true, meals: 2 }));
    expect(suggestLab(recent, [], null, today)).toBe('steady_meals');
    expect(suggestLab(recent, [], 'steady_meals', today)).toBe('strong_start');
    const pattern = { key: 'fiber_up' as const, dim: 'gut' as const, withAvg: 4, withoutAvg: 3, diff: 1, withDays: 3, withoutDays: 3 };
    const sleep = { ...pattern, key: 'good_sleep' as const };
    expect(suggestLab(recent, [sleep, pattern], null, today)).toBe('fiber_up');
    expect(suggestLab(recent, [pattern], 'fiber_up', today)).toBe('steady_meals');
    expect(suggestLab([], [], null, today)).toBe('strong_start');
  });
});
