import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { addToShoppingList, clearShoppingList, loadShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearGrocery, groceryStore } from '@/grocery/grocery.ts';
import { ShoppingScreen } from '@/screens/cook/ShoppingScreen.tsx';
import { CartRunScreen } from '@/screens/grocery/CartRunScreen.tsx';

import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await flush();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-07T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'queueMicrotask'] });
  await AsyncStorage.clear();
  await clearShoppingList(null, { erase: false });
  await clearGrocery(null, { erase: false });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  await loadShoppingList();
  await addToShoppingList(['2 eggs', '150 g chicken breast, sliced', '1 cup spinach'], 'Pesto bowl', 'cookbook');
  await addToShoppingList(['3 large eggs'], 'Shakshuka', 'cookbook');
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  await setReduceMotion(false);
});

describe('Cart Run (Stage 31)', () => {
  it('the shopping list offers delivery while there is something to get', async () => {
    await render(<ShoppingScreen />);
    await flush();
    expect(text()).toContain('Get it delivered');
    expect(text()).toContain('Pick a store and race through 3 things'); // the two egg lines are one
    await press('shopping-deliver');
    expect(router.push).toHaveBeenCalledWith('/cart-run');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('asks where you shop first, then remembers it', async () => {
    await render(<CartRunScreen />);
    await flush();
    expect(text()).toContain('Where do you shop?');
    expect(text()).toContain('Net AI never sees your cart.');
    await press('cart-store-walmart');
    expect(track).toHaveBeenCalledWith('grocery_store_set', { store: 'walmart' });
    expect(screen.getByTestId('cart-ready-title').props.children).toBe('3 things to get'); // the eggs are one card
    expect(text()).toContain('Shopping on Walmart');
    expect(text()).toContain('Your first cart run. Set the pace!');
    expect(text()).toContain('Chicken breast');
    expect(await AsyncStorage.getItem('net-ai/grocery/v1/user-1')).toContain('"store":"walmart"');
    await press('cart-change-store');
    expect(screen.getByTestId('cart-store-walmart').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await press('cart-store-target');
    expect(text()).toContain('Shopping on Target');
  });

  it('runs card by card: find it on the store, in my cart, skip, then the finish', async () => {
    groceryStore.set({ userId: 'user-1', store: 'walmart', bestPace: 30, runs: 2 });
    await render(<CartRunScreen />);
    await flush();
    expect(text()).toContain('Your best: 30s an item. Beat it!');
    await press('cart-start');
    expect(track).toHaveBeenCalledWith('cart_run_started', { store: 'walmart', items: 3 });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    // Aisle by aisle: spinach first.
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Spinach');
    expect(screen.getByTestId('cart-card-of').props.children).toBe('1 of 3');
    await press('cart-find');
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://www.walmart.com/search?q=spinach');
    await press('cart-got');
    expect(shoppingStore.get().items.find((i) => i.text === '1 cup spinach')!.checked).toBe(true);
    expect(screen.getByTestId('cart-progress').props.children).toBe('1 of 3 in the cart');

    await act(async () => {
      jest.advanceTimersByTime(20_000);
    });
    expect(screen.getByTestId('cart-timer').props.children).toBe('0:20');
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Chicken breast');
    expect(text()).toContain('150 g chicken breast, sliced');
    await press('cart-skip');
    expect(shoppingStore.get().items.find((i) => i.text.startsWith('150 g'))!.checked).toBe(false);

    // Both egg items go in with one card.
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Eggs');
    expect(text()).toContain('For 2 dishes');
    await press('cart-got');
    expect(shoppingStore.get().items.filter((i) => i.checked).map((i) => i.text)).toEqual(['2 eggs', '1 cup spinach', '3 large eggs']);

    expect(screen.getByTestId('cart-done-title').props.children).toBe('2 in the cart!');
    expect(text()).toContain('0:20');
    expect(text()).toContain('10s an item');
    expect(text()).toContain('1 is still on your list for next time');
    expect(text()).toContain('Your best: 30s an item'); // two in the cart is too few to count
    expect(track).toHaveBeenCalledWith('cart_run_done', { store: 'walmart', got: 2, skipped: 1, seconds: 20, new_best: false });
    await press('cart-checkout');
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith('https://www.walmart.com/cart');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('a clean, fast run is a full cart, a combo and a new best', async () => {
    await addToShoppingList(['Oats', 'Bananas'], null, 'typed');
    groceryStore.set({ userId: 'user-1', store: 'instacart', bestPace: 30, runs: 2 });
    await render(<CartRunScreen />);
    await flush();
    await press('cart-start');
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        jest.advanceTimersByTime(4_000);
      });
      await press('cart-got');
      if (i === 1) expect(text()).toContain('2 in a row!');
    }
    expect(screen.getByTestId('cart-done-title').props.children).toBe('Cart full!');
    expect(text()).toContain('Everything is in your Instacart cart.');
    expect(screen.getByTestId('cart-done-best').props.children).toBe('New best!');
    expect(groceryStore.get()).toEqual(expect.objectContaining({ bestPace: 4, runs: 3 }));
    expect(await AsyncStorage.getItem('net-ai/grocery/v1/user-1')).toContain('"bestPace":4');
  });

  it('skipping everything leaves the list as it was', async () => {
    groceryStore.set({ userId: 'user-1', store: 'kroger', bestPace: null, runs: 0 });
    await render(<CartRunScreen />);
    await flush();
    await press('cart-start');
    for (let i = 0; i < 3; i++) await press('cart-skip');
    expect(screen.getByTestId('cart-done-title').props.children).toBe('Nothing added this time');
    expect(text()).toContain('Everything is still on your list for next time.');
    expect(shoppingStore.get().items.every((i) => !i.checked)).toBe(true);
    expect(screen.queryByTestId('cart-checkout')).toBeNull();
    await press('cart-back-list');
    expect(router.back).toHaveBeenCalled();
  });

  it('says when there is nothing to get', async () => {
    await clearShoppingList('user-1', { erase: true });
    await loadShoppingList();
    groceryStore.set({ userId: 'user-1', store: 'target', bestPace: null, runs: 0 });
    await render(<CartRunScreen />);
    await flush();
    expect(text()).toContain('Nothing to get right now.');
    expect(screen.queryByTestId('cart-start')).toBeNull();
  });
});
