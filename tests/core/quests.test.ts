import { localTimeToInstant } from '@core/days.ts';
import type { MealRecord } from '@core/meals.ts';
import { allDone, evaluateQuests, LOGGING_QUESTS, PROTEIN_QUESTS, questsFor, VARIETY_QUESTS } from '@core/quests.ts';

const TZ = 'America/Chicago';
const DATE = '2026-12-01';
let n = 0;
function meal(h: number, protein: number, over: Partial<MealRecord> = {}, date = DATE): MealRecord {
  n += 1;
  return {
    id: `m${n}`,
    foodName: 'Meal',
    portion: '1 plate',
    servings: 1,
    caloriesPerServing: 500,
    proteinGPerServing: protein,
    proteinGAtLog: protein,
    isEstimate: true,
    source: 'photo',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: localTimeToInstant(date, h * 60, TZ).toISOString(),
    timezone: TZ,
    ...over,
  };
}
const run = (date: string, meals: MealRecord[], workouts: { date: string }[] = []) =>
  evaluateQuests({ date, meals, workouts, proteinTargetG: 112, timeZone: TZ });

describe("today's quests", () => {
  it('picks one logging, one protein and one variety quest, the same all day, changing day to day', () => {
    const week = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(questsFor);
    for (const [logging, protein, variety] of week) {
      expect(LOGGING_QUESTS).toContain(logging);
      expect(PROTEIN_QUESTS).toContain(protein);
      expect(VARIETY_QUESTS).toContain(variety);
    }
    expect(new Set(week.map((q) => q.join())).size).toBeGreaterThan(1);
    expect(questsFor(DATE)).toEqual(questsFor(DATE));
  });

  it('measures each quest from the day, with progress, and only ever about logging, protein or variety', () => {
    // Find the quests for DATE and check they move with the right meals.
    const quests = run(DATE, [meal(8, 40), meal(12, 30, { countsAsSwap: true, source: 'swap' })], [{ date: DATE }]);
    for (const q of quests) {
      expect(q.progress).toBeGreaterThanOrEqual(0);
      expect(q.progress).toBeLessThanOrEqual(1);
      expect(q.done).toBe(q.current >= q.need);
    }
    expect(run(DATE, []).every((q) => !q.done)).toBe(true);
  });

  it('counts each kind of quest the way it says', () => {
    // The same day of food (9am 20g, 1pm 40g swap, 7pm 60g meal idea, and a
    // workout), on enough dates that every quest gets picked at least once.
    const seen = new Map<string, { current: number; need: number; done: boolean }>();
    for (let i = 0; i < 30 && seen.size < 9; i++) {
      const date = new Date(Date.parse(`${DATE}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      const meals = [meal(9, 20, {}, date), meal(13, 40, { countsAsSwap: true, source: 'swap' }, date), meal(19, 60, { source: 'idea' }, date)];
      for (const q of run(date, meals, [{ date }])) seen.set(q.key, q);
    }
    expect(seen.size).toBe(9);
    expect(seen.get('log_early')).toMatchObject({ current: 1, done: true }); // 9am
    expect(seen.get('two_meals')).toMatchObject({ current: 3, need: 2, done: true });
    expect(seen.get('three_meals')).toMatchObject({ current: 3, need: 3, done: true });
    expect(seen.get('protein_target')).toMatchObject({ current: 120, need: 112, done: true });
    expect(seen.get('protein_half_by_2')).toMatchObject({ current: 60, need: 56, done: true }); // 9am and 1pm
    expect(seen.get('protein_30_meal')).toMatchObject({ current: 60, need: 30, done: true });
    expect(seen.get('swap')).toMatchObject({ current: 1, done: true });
    expect(seen.get('workout')).toMatchObject({ current: 1, done: true });
    expect(seen.get('idea')).toMatchObject({ current: 1, done: true });
  });

  it('does not count a late breakfast, protein after 2pm, or another day\'s workout', () => {
    const late = [meal(15, 80)];
    const quests = new Map<string, { current: number; done: boolean }>();
    for (let i = 0; i < 30 && quests.size < 9; i++) {
      const date = new Date(Date.parse(`${DATE}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
      for (const q of run(date, late.map((m) => ({ ...m, loggedAt: localTimeToInstant(date, 15 * 60, TZ).toISOString() })), [{ date: '2020-01-01' }])) quests.set(q.key, q);
    }
    expect(quests.get('log_early')).toMatchObject({ done: false });
    expect(quests.get('protein_half_by_2')).toMatchObject({ current: 0, done: false });
    expect(quests.get('workout')).toMatchObject({ current: 0, done: false });
  });

  it('is all done only when all three are', () => {
    expect(allDone([])).toBe(false);
    expect(allDone(run(DATE, []))).toBe(false);
  });
});
