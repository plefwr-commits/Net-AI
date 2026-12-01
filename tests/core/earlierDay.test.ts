import { canLogEarlierDay, EARLIER_DAY_MAX_DAYS_AGO, EARLIER_MEAL_MINUTES, earlierMealInstant } from '@core/earlierDay.ts';

const TODAY = '2026-11-30';

describe('adding a forgotten meal to an earlier day', () => {
  it('allows the 6 days before today, never today, the future or a bad date', () => {
    expect(EARLIER_DAY_MAX_DAYS_AGO).toBe(6);
    expect(canLogEarlierDay('2026-11-29', TODAY)).toBe(true);
    expect(canLogEarlierDay('2026-11-24', TODAY)).toBe(true);
    expect(canLogEarlierDay('2026-11-23', TODAY)).toBe(false);
    expect(canLogEarlierDay(TODAY, TODAY)).toBe(false);
    expect(canLogEarlierDay('2026-12-01', TODAY)).toBe(false);
    for (const bad of [null, undefined, '', 'yesterday', '2026-11-29T00:00', '2026-02-31', '2026-11-9']) {
      expect(canLogEarlierDay(bad, TODAY)).toBe(false);
    }
  });

  it('works across a month and a year', () => {
    expect(canLogEarlierDay('2026-12-31', '2027-01-02')).toBe(true);
  });

  it("saves it at a usual time for the meal, in that day's local time", () => {
    expect(EARLIER_MEAL_MINUTES).toEqual({ breakfast: 480, lunch: 750, snack: 930, dinner: 1110 });
    expect(new Date(earlierMealInstant('2026-11-28', 'breakfast', 'America/Chicago')).toISOString()).toBe('2026-11-28T14:00:00.000Z');
    expect(new Date(earlierMealInstant('2026-11-28', 'dinner', 'America/Chicago')).toISOString()).toBe('2026-11-29T00:30:00.000Z');
    // The day clocks go forward still gets its local lunch.
    expect(new Date(earlierMealInstant('2027-03-14', 'lunch', 'America/Chicago')).toISOString()).toBe('2027-03-14T17:30:00.000Z');
  });
});
