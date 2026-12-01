import { addDays } from '@core/days.ts';
import { emptyDay } from '@core/homeState.ts';
import { evaluateQuests } from '@core/quests.ts';
import { challengeFor, evaluateWeekChallenge, WEEK_CHALLENGES, WEEK_NEEDS, type WeekChallengeKey } from '@core/weekChallenge.ts';
import type { DayTotals } from '@core/types.ts';

const MONDAY = '2026-11-30';
const day = (offset: number, over: Partial<DayTotals> = {}): DayTotals => ({
  ...emptyDay(addDays(MONDAY, offset)),
  mealCount: 3,
  calories: 1800,
  proteinG: 120,
  rewardProteinG: 120,
  swapsMade: 1,
  firstLogMinutes: 8 * 60,
  ...over,
});

/** A Monday whose challenge is `key`. */
function mondayFor(key: WeekChallengeKey): string {
  for (let w = 0; w < 12; w++) {
    const monday = addDays(MONDAY, w * 7);
    if (challengeFor(monday) === key) return monday;
  }
  throw new Error(`no week for ${key}`);
}

describe("this week's challenge", () => {
  it('is the same all week and changes week to week, through every kind', () => {
    expect(challengeFor(MONDAY)).toBe(challengeFor(MONDAY));
    const six = Array.from({ length: 6 }, (_, w) => challengeFor(addDays(MONDAY, w * 7)));
    expect(new Set(six)).toEqual(new Set(WEEK_CHALLENGES));
  });

  it('counts only this week, up to today, by its own measure', () => {
    for (const key of WEEK_CHALLENGES) {
      const monday = mondayFor(key);
      const shift = (d: DayTotals) => ({ ...d, date: addDays(monday, Math.round((Date.parse(d.date) - Date.parse(MONDAY)) / 86_400_000)) });
      const days = [day(-1), day(0), day(1), day(2, { proteinG: 50, firstLogMinutes: 11 * 60 }), day(5)].map(shift);
      const today = addDays(monday, 3);
      const workouts = [{ date: monday }, { date: addDays(monday, 1) }, { date: addDays(monday, -2) }];
      const c = evaluateWeekChallenge({ today, days, meals: [], workouts, proteinTargetG: 112, timeZone: 'America/Chicago' });
      // With no meals, only a "Log a workout" quest on Monday or Tuesday can be done.
      const questsDone = [0, 1, 2, 3]
        .map((i) => addDays(monday, i))
        .reduce(
          (n, date) =>
            n + evaluateQuests({ date, meals: [], workouts: workouts.filter((w) => w.date === date), proteinTargetG: 112, timeZone: 'America/Chicago' }).filter((q) => q.done).length,
          0,
        );
      expect(c.key).toBe(key);
      expect(c.weekStart).toBe(monday);
      expect(c.need).toBe(WEEK_NEEDS[key]);
      // Monday to Wednesday count (Sunday before and Saturday after don't).
      const expected: Record<WeekChallengeKey, number> = { protein_days: 2, days_logged: 3, swaps: 3, early: 2, workouts: 2, quests: questsDone };
      expect({ key, current: c.current }).toEqual({ key, current: expected[key] });
      expect(c.done).toBe(c.current >= c.need);
    }
  });
});
