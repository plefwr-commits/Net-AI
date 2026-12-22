import { localTimeToInstant } from '@core/days.ts';
import type { MealRecord } from '@core/meals.ts';
import { findUsuals, MAX_USUALS, searchPast } from '@core/usuals.ts';

const TZ = 'America/Chicago';
let n = 0;
function logAt(date: string, h: number, over: Partial<MealRecord> = {}): MealRecord {
  n += 1;
  return {
    id: `m-${n}`,
    foodName: 'Greek yogurt',
    portion: '1 cup',
    servings: 1,
    caloriesPerServing: 150,
    proteinGPerServing: 20,
    proteinGAtLog: 20,
    isEstimate: false,
    source: 'search',
    swapId: null,
    swapOption: null,
    countsAsSwap: false,
    loggedAt: localTimeToInstant(date, h * 60, TZ).toISOString(),
    timezone: TZ,
    ...over,
  };
}
const at = (date: string, h: number) => localTimeToInstant(date, h * 60, TZ).getTime();

describe('your usuals', () => {
  it('groups the same meal however it was typed, and counts it', () => {
    const meals = [
      logAt('2026-11-20', 8),
      logAt('2026-11-21', 8, { foodName: '  greek  YOGURT ' }),
      logAt('2026-11-22', 13, { foodName: 'Chicken wrap', portion: '1 wrap' }),
    ];
    const usuals = findUsuals(meals, at('2026-11-30', 3), TZ); // nothing is near 3am
    expect(usuals.map((u) => [u.foodName.trim(), u.count])).toEqual([
      ['greek  YOGURT', 2],
      ['Chicken wrap', 1],
    ]);
  });

  it('uses the newest log for the numbers and servings', () => {
    const meals = [logAt('2026-11-20', 8), logAt('2026-11-28', 8, { servings: 2, caloriesPerServing: 160 })];
    expect(findUsuals(meals, at('2026-11-30', 12), TZ)[0]).toMatchObject({ servings: 2, caloriesPerServing: 160, count: 2 });
  });

  it('brings what is usually eaten around now to the front', () => {
    const meals = [
      ...['2026-11-20', '2026-11-21', '2026-11-22'].map((d) => logAt(d, 8, { foodName: 'Oatmeal' })),
      ...['2026-11-20', '2026-11-21'].map((d) => logAt(d, 19, { foodName: 'Salmon rice bowl' })),
    ];
    expect(findUsuals(meals, at('2026-11-30', 8), TZ)[0].foodName).toBe('Oatmeal'); // 3 + 3 near now
    expect(findUsuals(meals, at('2026-11-30', 19), TZ)[0].foodName).toBe('Salmon rice bowl'); // 2 + 2 beats 3
  });

  it('breaks ties by the most recent, and shows at most 8', () => {
    const meals = Array.from({ length: 12 }, (_, i) => logAt(`2026-11-${String(10 + i).padStart(2, '0')}`, 15, { foodName: `Meal ${i}` }));
    const usuals = findUsuals(meals, at('2026-11-30', 3), TZ);
    expect(usuals).toHaveLength(MAX_USUALS);
    expect(usuals[0].foodName).toBe('Meal 11');
  });
});

describe('searching what was logged before', () => {
  const past = findUsuals(
    [
      logAt('2026-11-30', 8),
      logAt('2026-11-29', 8),
      logAt('2026-11-29', 12, { foodName: 'Yogurt parfait with granola' }),
      logAt('2026-11-28', 12, { foodName: 'Plátano con crema' }),
      logAt('2026-11-28', 19, { foodName: 'Mac & cheese' }),
    ],
    at('2026-11-30', 9),
    TZ,
    Infinity,
  );
  const names = (q: string) => searchPast(past, q).map((u) => u.foodName);

  it('matches the start of every word typed, in any order, with or without accents', () => {
    expect(names('yog')).toEqual(['Greek yogurt', 'Yogurt parfait with granola']); // the usual first
    expect(names('gre yog')).toEqual(['Greek yogurt']);
    expect(names('granola yogurt')).toEqual(['Yogurt parfait with granola']);
    expect(names('platano')).toEqual(['Plátano con crema']);
    expect(names('mac cheese')).toEqual(['Mac & cheese']);
  });

  it('finds nothing for the middle of a word, or for nothing typed', () => {
    expect(names('ogurt')).toEqual([]);
    expect(names('  ')).toEqual([]);
    expect(names('greek salad')).toEqual([]);
  });
});
