import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MealRecord } from '@core/meals.ts';

import { clearMealExtras, keepMealExtras, withMealExtras } from '@/meals/mealExtras.ts';

// A server from before Stage 43 saves a meal without its plants and fiber. The
// phone keeps them, so a scan still grows the garden.

const meal = (id: string, over: Partial<MealRecord> = {}): MealRecord => ({
  id,
  foodName: 'Burrito bowl',
  portion: '1 bowl',
  servings: 1,
  caloriesPerServing: 600,
  proteinGPerServing: 40,
  proteinGAtLog: 40,
  isEstimate: true,
  source: 'photo',
  swapId: null,
  swapOption: null,
  countsAsSwap: false,
  loggedAt: '2026-12-01T18:00:00.000Z',
  timezone: 'America/New_York',
  plants: null,
  fiberGPerServing: null,
  ...over,
});

beforeEach(() => AsyncStorage.clear());

describe('meal extras', () => {
  it('puts back what the server lost, and keeps two meals saved at once', async () => {
    await Promise.all([
      keepMealExtras('u1', meal('a', { plants: ['corn'], fiberGPerServing: 9 })),
      keepMealExtras('u1', meal('b', { plants: ['rice'] })),
    ]);
    const back = await withMealExtras('u1', [meal('a'), meal('b'), meal('c')]);
    expect(back.map((m) => [m.id, m.plants, m.fiberGPerServing])).toEqual([
      ['a', ['corn'], 9],
      ['b', ['rice'], null],
      ['c', null, null],
    ]);
  });

  it('never overrides a server that knows', async () => {
    await keepMealExtras('u1', meal('a', { plants: ['corn'], fiberGPerServing: 9 }));
    const [back] = await withMealExtras('u1', [meal('a', { plants: ['apple'], fiberGPerServing: 3 })]);
    expect(back).toMatchObject({ plants: ['apple'], fiberGPerServing: 3 });
  });

  it('belongs to one account, forgets old meals, and goes when the account does', async () => {
    await keepMealExtras('u1', meal('old', { plants: ['corn'], loggedAt: '2026-10-01T18:00:00.000Z' }));
    await keepMealExtras('u1', meal('new', { plants: ['rice'] }));
    expect((await withMealExtras('u2', [meal('new')]))[0].plants).toBeNull();
    expect((await withMealExtras('u1', [meal('old')]))[0].plants).toBeNull();
    await clearMealExtras('u1', { erase: false });
    expect((await withMealExtras('u1', [meal('new')]))[0].plants).toEqual(['rice']);
    await clearMealExtras('u1', { erase: true });
    expect((await withMealExtras('u1', [meal('new')]))[0].plants).toBeNull();
  });

  it('survives a broken file', async () => {
    await AsyncStorage.setItem('net-ai/meal-extras/v1/u1', '{oops');
    expect(await withMealExtras('u1', [meal('a')])).toHaveLength(1);
  });
});
