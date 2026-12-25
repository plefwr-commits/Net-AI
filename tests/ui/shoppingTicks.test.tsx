// Ticking things off the shopping list: the tick is saved at the tap, but the row
// stays in its aisle until the ticking pauses, so nothing moves under a thumb.
// Then it goes to the cart, and the last one fills the basket.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

import type { ShoppingItem } from '@core/shopping.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { addToShoppingList, clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { basketFoods } from '@/screens/cook/AllShopped.tsx';
import { ShoppingScreen } from '@/screens/cook/ShoppingScreen.tsx';
import { duration } from '@/theme/tokens.ts';

import { allText, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/lib/haptics.ts', () => ({ ...jest.requireActual('@/lib/haptics.ts'), playHaptic: jest.fn() }));
jest.mock('@/lib/sounds.ts', () => ({ ...jest.requireActual('@/lib/sounds.ts'), playSound: jest.fn() }));

const text = () => allText(screen.toJSON()).join(' | ');
const items = () => shoppingStore.get().items;
const row = (t: string) => `shopping-item-${items().find((i) => i.text === t)!.id}`;
const inCart = (t: string) => (screen.queryByTestId('shopping-cart') ? within(screen.getByTestId('shopping-cart')).queryByText(t) !== null : false);
/** Sliding off and closing up, whoever goes last. */
const LEAVES = duration.slideAway + duration.closeUp + duration.shopStagger * 6;

async function after(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function tap(t: string) {
  await fireEvent.press(screen.getByTestId(row(t)));
  await after(0);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z') });
  await setReduceMotion(false);
  await AsyncStorage.clear();
  await clearShoppingList(null, { erase: false });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  await addToShoppingList(['2 eggs', '1 cup rice', '1 cucumber', '2 avocados'], 'Rice bowl', 'cookbook');
  jest.clearAllMocks();
  await render(<ShoppingScreen />);
  await after(0);
});

afterEach(async () => {
  await setReduceMotion(true);
  jest.useRealTimers();
});

describe('Ticking the shopping list', () => {
  it('saves the tick at the tap, and moves the row only once the ticking pauses', async () => {
    await tap('2 eggs');
    expect(items().find((i) => i.text === '2 eggs')?.checked).toBe(true);
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/shopping/v1/user-1'))!).find((i: ShoppingItem) => i.text === '2 eggs').checked).toBe(true);
    expect(text()).toContain('3 to get, 1 in the cart');
    // Still in its aisle, ticked.
    expect(within(screen.getByTestId('shopping-aisle-dairy')).getByText('2 eggs')).toBeTruthy();
    expect(screen.getByTestId(row('2 eggs')).props.accessibilityState).toEqual({ checked: true });
    expect(screen.queryByTestId('shopping-cart')).toBeNull();

    // Another tick before the pause: neither has moved.
    await after(duration.shopQuiet - 200);
    await tap('1 cucumber');
    await after(duration.shopQuiet - 200);
    expect(screen.getByTestId('shopping-aisle-dairy')).toBeTruthy();
    expect(within(screen.getByTestId('shopping-aisle-produce')).getByText('1 cucumber')).toBeTruthy();

    // Quiet now: both go.
    await after(200 + LEAVES);
    expect(screen.queryByTestId('shopping-aisle-dairy')).toBeNull();
    expect(within(screen.getByTestId('shopping-aisle-produce')).queryByText('1 cucumber')).toBeNull();
    expect(inCart('2 eggs') && inCart('1 cucumber')).toBe(true);
  });

  it('unticks a row that has not gone yet, and it stays', async () => {
    await tap('2 eggs');
    await tap('2 eggs');
    expect(items().every((i) => !i.checked)).toBe(true);
    expect(screen.getByTestId(row('2 eggs')).props.accessibilityState).toEqual({ checked: false });
    await after(duration.shopQuiet + LEAVES);
    expect(within(screen.getByTestId('shopping-aisle-dairy')).getByText('2 eggs')).toBeTruthy();
    expect(screen.queryByTestId('shopping-cart')).toBeNull();
    expect(text()).toContain('4 to get');
  });

  it('gives a finished aisle a buzz of its own', async () => {
    await tap('1 cucumber');
    expect(playHaptic).toHaveBeenLastCalledWith('tick');
    await tap('2 avocados');
    expect(playHaptic).toHaveBeenLastCalledWith('log');
  });

  it('fills the basket after the last one has gone, once', async () => {
    for (const t of ['2 eggs', '1 cup rice', '1 cucumber', '2 avocados']) await tap(t);
    expect(playHaptic).toHaveBeenLastCalledWith('stepDone');
    expect(playSound).toHaveBeenCalledWith('quests');
    expect(track).toHaveBeenCalledWith('shopping_done', { items: 4 });
    expect(text()).toContain('All 4 in the cart');
    expect(screen.queryByTestId('shopping-all-done')).toBeNull();
    await after(duration.shopLast + LEAVES);
    const done = within(screen.getByTestId('shopping-all-done'));
    expect(done.getByTestId('shopping-basket', { includeHiddenElements: true })).toBeTruthy();
    expect(done.getByTestId('food-art-egg', { includeHiddenElements: true })).toBeTruthy();
    expect(done.getByText('All shopped! Time to cook.')).toBeTruthy();
    expect(['2 eggs', '1 cup rice', '1 cucumber', '2 avocados'].every(inCart)).toBe(true);
    await after(duration.confetti * 2);
    expect(track).toHaveBeenCalledTimes(1);
  });
});

describe('What goes in the basket', () => {
  const item = (over: Partial<ShoppingItem>): ShoppingItem => ({ id: String(over.text), text: 'x', aisle: 'other', dish: null, checked: true, addedAt: '2026-11-30T18:00:00Z', ...over });

  it('is what was on the list: fresh things first, each once, never a plate, never too many', () => {
    expect(
      basketFoods([
        item({ text: '1 tsp honey', aisle: 'pantry' }),
        item({ text: '2 eggs', aisle: 'dairy' }),
        item({ text: '1 banana', aisle: 'produce' }),
        item({ text: '2 bananas', aisle: 'produce' }),
        item({ text: '5 oz shrimp', aisle: 'protein' }),
      ]),
    ).toEqual(['banana', 'fish', 'egg']);
    const many = ['1 banana', '1 apple', '1 cucumber', 'Cheddar cheese', '2 eggs', '5 oz salmon'].map((text) => item({ text, aisle: 'produce' }));
    expect(basketFoods(many)).toHaveLength(4);
  });

  it('still holds something when nothing on the list has a drawing', () => {
    expect(basketFoods([item({ text: 'Paper towels' })]).length).toBeGreaterThan(0);
  });
});
