// Better help 3: the weeks, the stages and what each one asks of food. All of
// it is worked out on the phone from one date, so every edge is checked here.

import {
  babyNeeds,
  babyNow,
  BABY_KEEP_DAYS,
  BABY_SIGNS,
  babySigns,
  type BabyNow,
  type BabyPlan,
  birthDateFor,
  birthDateOk,
  CALL_SIGNS,
  cleanBabyDay,
  cleanBabyPlan,
  dueDateFor,
  dueDateOk,
  NEWBORN_SIGNS,
  PAST_DUE_DAYS,
  PREGNANCY_DAYS,
  pregnancyRules,
  PREGNANT_SIGNS,
  STAGE_KCAL,
  stageIronMg,
  stageKcal,
  stageNeeds,
  withBabyDay,
} from '@core/baby.ts';
import { EASY_ON_BURN, ONE_HAND_DISHES, QUEASY_DISHES } from '@core/babyDishes.ts';
import { addDays } from '@core/days.ts';
import { fiberTargetG } from '@core/plants.ts';
import { computeTargets } from '@core/nutrition.ts';
import { HOUSE_DISHES } from '@core/recipes.ts';
import type { BodyProfile } from '@core/types.ts';

const TODAY = '2026-12-23';
/** Pregnant for this many weeks and days. */
const at = (weeks: number, days = 0): BabyPlan => ({ kind: 'expecting', due: addDays(TODAY, PREGNANCY_DAYS - weeks * 7 - days) });
const expecting = (plan: BabyPlan) => babyNow(plan, TODAY) as Extract<BabyNow, { kind: 'expecting' }>;
const born = (daysAgo: number, feeding = true) => babyNow({ kind: 'born', on: addDays(TODAY, -daysAgo), feeding }, TODAY) as Extract<BabyNow, { kind: 'born' }>;

describe('where she is in a pregnancy (Better help 3)', () => {
  it('counts the usual way: 40 weeks to the due date', () => {
    expect(expecting(at(0)).week).toBe(0);
    expect(expecting(at(22, 6)).week).toBe(22);
    expect(expecting(at(23)).week).toBe(23);
    expect(expecting(at(39, 6))).toMatchObject({ week: 39, dueNow: false });
    expect(expecting(at(40))).toMatchObject({ week: 40, dueNow: true });
  });

  it('changes trimester at 14 and 28 weeks', () => {
    const stages = [at(0), at(13, 6), at(14), at(27, 6), at(28), at(40)].map((p) => expecting(p).stage);
    expect(stages).toEqual(['first', 'first', 'second', 'second', 'third', 'third']);
  });

  it('never takes a due date that has passed for a birth, and stops counting three weeks after it', () => {
    const last = expecting({ kind: 'expecting', due: addDays(TODAY, -PAST_DUE_DAYS) });
    expect(last).toMatchObject({ week: 43, dueNow: true, longPast: false });
    const after = expecting({ kind: 'expecting', due: addDays(TODAY, -PAST_DUE_DAYS - 1) });
    expect(after).toMatchObject({ kind: 'expecting', week: null, longPast: true });
    expect(stageKcal(after)).toBe(0);
  });

  it('works without a date, and makes nothing up', () => {
    expect(expecting({ kind: 'expecting', due: null })).toEqual({ kind: 'expecting', due: null, week: null, stage: null, dueNow: false, longPast: false });
    expect(babyNow(null, TODAY)).toBeNull();
    expect(babyNow({ kind: 'ended' }, TODAY)).toEqual({ kind: 'ended' });
  });

  it('follows a baby for the first year, and for as long as she breastfeeds', () => {
    expect(born(0)).toMatchObject({ days: 0, stage: 'newborn', active: true });
    expect(born(83).stage).toBe('newborn');
    expect(born(84).stage).toBe('later');
    expect(born(365, false).active).toBe(true);
    expect(born(366, false).active).toBe(false);
    expect(born(500, true).active).toBe(true);
    // A clock set back can't make a baby's age negative.
    expect(babyNow({ kind: 'born', on: addDays(TODAY, 3), feeding: true }, TODAY)).toMatchObject({ days: 0, stage: 'newborn' });
  });
});

describe('dates from a month and a day (Better help 3)', () => {
  it('finds the year of a due date, over the new year and back', () => {
    expect(dueDateFor(4, 10, TODAY)).toBe('2027-04-10');
    expect(dueDateFor(12, 23, TODAY)).toBe(TODAY);
    expect(dueDateFor(12, 28, TODAY)).toBe('2026-12-28');
    // A few days late is still a due date.
    expect(dueDateFor(12, 10, TODAY)).toBe('2026-12-10');
    expect(dueDateFor(12, 28, '2027-01-05')).toBe('2026-12-28');
    // Too far off either way isn't one.
    expect(dueDateFor(11, 20, TODAY)).toBeNull();
    expect(dueDateFor(10, 15, TODAY)).toBeNull();
  });

  it('holds from three weeks ago to 40 weeks from now', () => {
    const holds = (n: number) => dueDateOk(addDays(TODAY, n), TODAY);
    expect([-PAST_DUE_DAYS - 1, -PAST_DUE_DAYS, 0, PREGNANCY_DAYS, PREGNANCY_DAYS + 1].map(holds)).toEqual([false, true, true, true, false]);
  });

  it('takes the last such day for a birth, never one to come', () => {
    expect(birthDateFor(12, 23, TODAY)).toBe(TODAY);
    expect(birthDateFor(12, 24, TODAY)).toBe('2025-12-24');
    expect(birthDateFor(3, 1, TODAY)).toBe('2026-03-01');
    const holds = (n: number) => birthDateOk(addDays(TODAY, n), TODAY);
    expect([1, 0, -730, -731].map(holds)).toEqual([false, true, true, false]);
  });

  it('never makes up a day the month does not have', () => {
    expect(dueDateFor(2, 30, TODAY)).toBeNull();
    expect(dueDateFor(2, 29, TODAY)).toBeNull();
    expect(dueDateFor(2, 29, '2027-12-20')).toBe('2028-02-29');
    expect(birthDateFor(4, 31, TODAY)).toBeNull();
  });
});

describe('what each stage asks of food (Better help 3)', () => {
  it('adds what US advice gives, and nothing in the first trimester', () => {
    expect([at(6), at(20), at(33)].map((p) => stageKcal(expecting(p)))).toEqual([0, 340, 450]);
    expect(stageKcal(born(30, true))).toBe(STAGE_KCAL.feeding);
    expect(stageKcal(born(30, false))).toBe(0);
    for (const none of [null, babyNow({ kind: 'ended' }, TODAY), babyNow({ kind: 'expecting', due: null }, TODAY)]) expect(stageKcal(none)).toBe(0);
  });

  it('puts that food into her day, and only while her plan says pregnant or breastfeeding', () => {
    const body: BodyProfile = { sex: 'female', birthDate: '1996-04-12', heightCm: 165, weightKg: 64, goal: 'maintain', pregnantOrBreastfeeding: true };
    const plain = computeTargets(body, TODAY);
    const more = computeTargets({ ...body, extraKcal: 340 }, TODAY);
    expect(more.calories - plain.calories).toBeGreaterThanOrEqual(330);
    expect(more.calories - plain.calories).toBeLessThanOrEqual(350);
    expect(computeTargets({ ...body, pregnantOrBreastfeeding: false, extraKcal: 340 }, TODAY)).toEqual(computeTargets({ ...body, pregnantOrBreastfeeding: false }, TODAY));
    expect(fiberTargetG(more.maintainCalories, true)).toBeGreaterThanOrEqual(fiberTargetG(plain.maintainCalories, true));
  });

  it('keeps suggestions careful while pregnant, not after the birth, and leaves it to the plan when she has not said', () => {
    expect(pregnancyRules(at(10))).toBe(true);
    expect(pregnancyRules({ kind: 'expecting', due: null })).toBe(true);
    expect(pregnancyRules({ kind: 'born', on: TODAY, feeding: true })).toBe(false);
    expect(pregnancyRules({ kind: 'ended' })).toBe(false);
    expect(pregnancyRules(null)).toBeNull();
  });

  it('knows how much iron a day takes at each stage (NIH)', () => {
    expect([babyNow(at(10), TODAY), born(20, true), born(20, false), null].map(stageIronMg)).toEqual([27, 9, 18, null]);
  });

  it('picks dishes by what each stage brings', () => {
    expect(stageNeeds(expecting(at(8)))).toEqual(['queasy', 'sleep']);
    expect(stageNeeds(expecting(at(20)))).toEqual(['energy', 'backedUp']);
    expect(stageNeeds(expecting(at(35)))).toEqual(['heartburn', 'energy']);
    expect(stageNeeds(born(10))).toEqual(['oneHand', 'sleep']);
    expect(stageNeeds(born(200))).toEqual(['energy', 'sleep']);
    expect(stageNeeds(null)).toEqual(['sleep', 'energy']);
  });

  it('only names dishes the app has', () => {
    const keys = new Set(HOUSE_DISHES.map((r) => r.key));
    for (const key of [...Object.keys(QUEASY_DISHES), ...Object.keys(EASY_ON_BURN), ...Object.keys(ONE_HAND_DISHES)]) expect([key, keys.has(key)]).toEqual([key, true]);
  });
});

describe('how her body feels today (Better help 3)', () => {
  it('asks about the signs of her stage, and stops after the first year', () => {
    expect(babySigns(expecting(at(9)))).toBe(PREGNANT_SIGNS);
    expect(babySigns(born(40))).toBe(NEWBORN_SIGNS);
    expect(babySigns(born(500, false))).toEqual([]);
    expect(babySigns(babyNow({ kind: 'ended' }, TODAY))).toEqual([]);
    expect(babySigns(null)).toEqual([]);
    for (const s of [...PREGNANT_SIGNS, ...NEWBORN_SIGNS]) expect(BABY_SIGNS).toContain(s);
    // The two that can mean a call are only asked while pregnant.
    for (const s of CALL_SIGNS) expect(PREGNANT_SIGNS).toContain(s);
  });

  it('turns every sign into something food can do, each once', () => {
    for (const s of BABY_SIGNS) expect(babyNeeds([s])).toHaveLength(1);
    expect(babyNeeds(['queasy', 'headache', 'swelling'])).toEqual(['queasy', 'sore']);
    expect(babyNeeds([])).toEqual([]);
  });

  it('keeps one answer a day, newest first, for about four months', () => {
    const old = { date: addDays(TODAY, -BABY_KEEP_DAYS - 1), signs: ['queasy' as const] };
    const kept = { date: addDays(TODAY, -BABY_KEEP_DAYS), signs: ['queasy' as const] };
    const list = withBabyDay([{ date: TODAY, signs: ['queasy'] }, kept, old], { date: TODAY, signs: ['heartburn'] });
    expect(list).toEqual([{ date: TODAY, signs: ['heartburn'] }, kept]);
  });
});

describe('what comes back from the phone (Better help 3)', () => {
  it('reads a stored plan, and nothing that is not one', () => {
    expect(cleanBabyPlan({ kind: 'expecting', due: '2027-04-10', extra: 1 })).toEqual({ kind: 'expecting', due: '2027-04-10' });
    expect(cleanBabyPlan({ kind: 'expecting', due: null })).toEqual({ kind: 'expecting', due: null });
    expect(cleanBabyPlan({ kind: 'born', on: '2026-11-01' })).toEqual({ kind: 'born', on: '2026-11-01', feeding: false });
    // Ended keeps nothing but that.
    expect(cleanBabyPlan({ kind: 'ended', due: '2027-04-10' })).toEqual({ kind: 'ended' });
    for (const bad of [null, 'expecting', {}, { kind: 'expecting' }, { kind: 'expecting', due: 'soon' }, { kind: 'born', on: null }, { kind: 'twins' }]) expect(cleanBabyPlan(bad)).toBeNull();
  });

  it('reads a stored day, and nothing that is not one', () => {
    expect(cleanBabyDay({ date: TODAY, signs: ['oneHand', 'queasy', 'x'] })).toEqual({ date: TODAY, signs: ['queasy', 'oneHand'] });
    for (const bad of [null, 3, {}, { date: 'today', signs: [] }, { date: TODAY }]) expect(cleanBabyDay(bad)).toBeNull();
  });
});
