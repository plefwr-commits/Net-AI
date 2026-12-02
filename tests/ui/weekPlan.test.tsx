import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearPlan, planStore } from '@/cook/weekPlan.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { TonightCard } from '@/screens/home/TonightCard.tsx';
import { PlanScreen } from '@/screens/plan/PlanScreen.tsx';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const TODAY = '2026-12-02';
const dishes = () => planStore.get().dishes;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, 12pm in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  await cacheProfile(profile);
  await clearPlan(null, { erase: false });
  await clearShoppingList(null, { erase: false });
  chefSessionStore.set(null);
  homeDataStore.set({ server: emptyServerSnapshot('2026-12-02T17:00:00.000Z'), status: 'ready', loads: 1 });
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('Plan your week (Stage 22)', () => {
  it('fills the week with seven different dinners in one tap', async () => {
    await render(<PlanScreen />);
    await flush();
    expect(screen.getByTestId('plan-empty')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('plan-fill'));
    await flush();
    expect(dishes()).toHaveLength(7);
    expect(new Set(dishes().map((d) => d.recipe.name)).size).toBe(7);
    expect(dishes().every((d) => d.slot === 'dinner')).toBe(true);
    expect(screen.getByTestId('plan-status').props.children).toBe('7 of 7 planned, 0 cooked');
    expect(text()).toContain('Planned 7 dishes');
    expect(screen.getByTestId('plan-shop')).toBeTruthy(); // nothing empty: the button shops
    expect(track).toHaveBeenCalledWith('plan_filled', { slot: 'dinner', count: 7 });
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/plan/v1/user-1')) ?? '[]')).toHaveLength(7);
    expect(text()).not.toMatch(BANNED);
  });

  it('cooks a planned dish in Chef mode, which logs it and ticks it off', async () => {
    await render(<PlanScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('plan-fill'));
    await flush();
    const name = screen.getByTestId(`plan-dish-${TODAY}-name`).props.children as string;
    await fireEvent.press(screen.getByTestId(`plan-cook-${TODAY}`));
    expect(router.push).toHaveBeenCalledWith('/cook');
    expect(chefSessionStore.get()?.recipe.name).toBe(name);
    await act(async () => chefSessionStore.get()?.onMade());
    await flush();
    expect(outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal.foodName] : []))).toEqual([name]);
    expect(screen.getByTestId(`plan-cooked-${TODAY}`)).toBeTruthy();
    expect(screen.getByTestId('plan-status').props.children).toBe('7 of 7 planned, 1 cooked');
  });

  it('swaps, removes, and picks a dish for an empty day', async () => {
    await render(<PlanScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('plan-fill'));
    await flush();
    const before = screen.getByTestId(`plan-dish-${TODAY}-name`).props.children;
    await fireEvent.press(screen.getByTestId(`plan-swap-${TODAY}`));
    await flush();
    expect(screen.getByTestId(`plan-dish-${TODAY}-name`).props.children).not.toBe(before);
    await fireEvent.press(screen.getByTestId(`plan-remove-${TODAY}`));
    await flush();
    expect(screen.getByTestId(`plan-add-${TODAY}`)).toBeTruthy();
    expect(screen.getByTestId('plan-fill')).toBeTruthy(); // a day is empty again
    await fireEvent.press(screen.getByTestId(`plan-add-${TODAY}`));
    expect(screen.getByTestId('plan-picker')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('plan-pick-recipe-0'));
    await flush();
    expect(screen.getByTestId(`plan-dish-${TODAY}`)).toBeTruthy();
    expect(dishes()).toHaveLength(7);
  });

  it("shops for the week's ingredients", async () => {
    await render(<PlanScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('plan-fill'));
    await flush();
    await fireEvent.press(screen.getByTestId('plan-shop'));
    await flush();
    const items = shoppingStore.get().items;
    expect(items.length).toBeGreaterThan(7);
    expect(new Set(items.map((i) => i.dish)).size).toBe(7);
    expect(text()).toMatch(/Added \d+ to your list/);
    expect(track).toHaveBeenCalledWith('plan_shopped', { count: items.length });
  });

  it('plans breakfast separately', async () => {
    await render(<PlanScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('plan-slot-breakfast'));
    await fireEvent.press(screen.getByTestId('plan-fill'));
    await flush();
    expect(dishes().every((d) => d.slot === 'breakfast')).toBe(true);
    await fireEvent.press(screen.getByTestId('plan-slot-dinner'));
    expect(screen.getByTestId('plan-empty')).toBeTruthy();
  });

  it("shows tonight's dish on Home, ready to cook", async () => {
    const dish = {
      id: 'd1',
      date: TODAY,
      slot: 'dinner' as const,
      cooked: false,
      recipe: { name: 'Chicken pesto flatbread', proteinG: 42, calories: 520, minutes: 20, ingredients: ['flatbread'], steps: ['Bake.', 'Eat.'] },
    };
    await render(<TonightCard dish={dish} today={TODAY} />);
    expect(text()).toContain('Tonight');
    expect(screen.getByTestId('tonight-name').props.children).toBe('Chicken pesto flatbread');
    await fireEvent.press(screen.getByTestId('tonight-cook'));
    expect(chefSessionStore.get()?.recipe.name).toBe('Chicken pesto flatbread');
  });
});
