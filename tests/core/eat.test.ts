// "What should I eat?": which page it opens on, and what the answer for right
// now is for, over a whole day.

import type { MealKind } from '@core/aiSchemas.ts';
import { EAT_TABS, eatMoment, eatTab, firstTab, mealsHad, nextOf } from '@core/eat.ts';
import type { MealRecord } from '@core/meals.ts';

const at = (hour: number, minute = 0) => hour * 60 + minute;
const had = (...meals: MealKind[]) => new Set<MealKind>(meals);
const moment = (minutes: number, meals: ReadonlySet<MealKind> = had(), tonight = false) => {
  const m = eatMoment({ minutes, had: meals, tonight });
  return m.bite === null ? m.meal : m.bite;
};
const meal = (loggedAt: string, over: Partial<MealRecord> = {}) => ({ id: loggedAt, loggedAt, deletedAt: null, foodName: 'Eggs', ...over }) as unknown as MealRecord;

describe('the answer for right now', () => {
  it('is for the meal of the hour, until it has been had', () => {
    expect(moment(at(8))).toBe('breakfast');
    expect(moment(at(8), had('breakfast'))).toBe('morning');
    expect(moment(at(12, 30))).toBe('lunch');
    expect(moment(at(12, 30), had('breakfast', 'lunch'))).toBe('afternoon');
    expect(moment(at(18))).toBe('dinner');
    expect(moment(at(18), had('dinner'))).toBe('evening');
  });

  it('is a snack between meals, by its time of day', () => {
    expect(moment(at(15, 30))).toBe('afternoon');
    expect(moment(at(22, 30))).toBe('late');
    // 1am still belongs to the day before (the app day runs to 2am).
    expect(moment(at(25))).toBe('late');
  });

  it("is a bite before dinner once dinner has its own page, and never dinner twice", () => {
    expect(moment(at(18), had(), true)).toBe('before');
    expect(moment(at(18), had('dinner'), true)).toBe('evening');
    // The rest of the day doesn't change.
    expect(moment(at(12), had(), true)).toBe('lunch');
    expect(moment(at(15, 30), had(), true)).toBe('afternoon');
  });

  it('always has something to answer, whatever the minute', () => {
    for (let m = 0; m < 26 * 60; m += 7)
      for (const tonight of [true, false])
        for (const meals of [had(), had('breakfast', 'lunch', 'dinner', 'snack')]) {
          const x = eatMoment({ minutes: m, had: meals, tonight });
          expect(x.meal === 'snack').toBe(x.bite !== null);
        }
  });
});

describe('the page it opens on', () => {
  it("is tonight's dinner while it's time for it, and now the rest of the day", () => {
    expect(firstTab({ minutes: at(17, 30), had: had(), tonight: true })).toBe('tonight');
    expect(firstTab({ minutes: at(17, 30), had: had('dinner'), tonight: true })).toBe('now');
    // The table isn't known yet, or it's a night off.
    expect(firstTab({ minutes: at(17, 30), had: had(), tonight: false })).toBe('now');
    for (const hour of [7, 12, 15, 23]) expect(firstTab({ minutes: at(hour), had: had(), tonight: true })).toBe('now');
  });

  it('takes only a page there is from a link', () => {
    for (const tab of EAT_TABS) expect(eatTab(tab)).toBe(tab);
    for (const odd of ['dinner', '', undefined, null, 3, ['now']]) expect(eatTab(odd)).toBeNull();
  });
});

describe('small parts', () => {
  it('knows the meals had today by the time they were logged, and no other day', () => {
    const tz = 'America/Chicago';
    const meals = [meal('2026-11-30T14:00:00.000Z'), meal('2026-12-01T00:30:00.000Z'), meal('2026-11-29T18:00:00.000Z')];
    // 8am and 6:30pm on Monday; Sunday's lunch isn't today's.
    expect([...mealsHad(meals, '2026-11-30', tz)].sort()).toEqual(['breakfast', 'dinner']);
    expect(mealsHad([], '2026-11-30', tz).size).toBe(0);
  });

  it('goes to the next one, around and around', () => {
    expect(nextOf(['a', 'b', 'c'], 'a')).toBe('b');
    expect(nextOf(['a', 'b', 'c'], 'c')).toBe('a');
    expect(nextOf(['a', 'b'], null)).toBe('a');
    expect(nextOf(['a', 'b'], 'gone')).toBe('a');
    expect(nextOf(['a'], 'a')).toBe('a');
    expect(nextOf([], 'a')).toBeNull();
  });
});
