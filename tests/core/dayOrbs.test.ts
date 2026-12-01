import { dayStory, weekOrbs } from '@core/dayOrbs.ts';
import { emptyDay } from '@core/homeState.ts';
import type { MealRecord } from '@core/meals.ts';
import type { DayTotals } from '@core/types.ts';

const TODAY = '2026-12-02'; // Wednesday
const TZ = 'America/Chicago';
const day = (date: string, over: Partial<DayTotals> = {}): DayTotals => ({ ...emptyDay(date), mealCount: 2, calories: 1200, proteinG: 56, rewardProteinG: 56, ...over });
const meal = (id: string, loggedAt: string): MealRecord => ({
  id,
  foodName: id,
  portion: '1 plate',
  servings: 1,
  caloriesPerServing: 500,
  proteinGPerServing: 30,
  proteinGAtLog: 30,
  isEstimate: true,
  source: 'photo',
  swapId: null,
  swapOption: null,
  countsAsSwap: false,
  loggedAt,
  timezone: TZ,
});

describe('day orbs', () => {
  it('shows Monday to Sunday of this week, filled by protein, today marked, the rest of the week still to come', () => {
    const orbs = weekOrbs([day('2026-11-30', { proteinG: 112 }), day('2026-12-01'), day('2026-11-29', { proteinG: 200 })], TODAY, 112);
    expect(orbs.map((o) => o.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(orbs[0]).toMatchObject({ weekday: 1, fill: 1, hit: true, logged: true, future: false });
    expect(orbs[1]).toMatchObject({ fill: 0.5, hit: false, logged: true });
    expect(orbs[2]).toMatchObject({ isToday: true, fill: 0, logged: false, future: false });
    expect(orbs.slice(3).every((o) => o.future && o.fill === 0)).toBe(true);
  });

  it('never overfills an orb', () => {
    expect(weekOrbs([day(TODAY, { proteinG: 400 })], TODAY, 112)[2].fill).toBe(1);
  });
});

describe('the story of a day', () => {
  const base = { today: TODAY, timeZone: TZ, proteinTargetG: 112, workouts: [] };

  it('tells a target day as a strong day, with its meals in order', () => {
    const story = dayStory({
      ...base,
      date: '2026-12-01',
      days: [day('2026-12-01', { proteinG: 120, swapsMade: 1 })],
      meals: [meal('dinner', '2026-12-02T01:00:00.000Z'), meal('lunch', '2026-12-01T18:00:00.000Z'), meal('other day', '2026-11-30T18:00:00.000Z')],
    });
    expect(story).toMatchObject({ kind: 'hit', proteinG: 120, swaps: 1, calories: 1200 });
    expect(story.meals.map((m) => m.id)).toEqual(['lunch', 'dinner']);
  });

  it('praises showing up on a logged day, offers a fresh start on an empty one, and waits on the future', () => {
    const days = [day('2026-12-01')];
    expect(dayStory({ ...base, date: '2026-12-01', days, meals: [] }).kind).toBe('logged');
    expect(dayStory({ ...base, date: '2026-11-30', days, meals: [] }).kind).toBe('empty');
    expect(dayStory({ ...base, date: '2026-12-05', days, meals: [] }).kind).toBe('future');
  });
});
