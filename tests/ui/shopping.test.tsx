import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Share } from 'react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { toCookbookRecipe } from '@/cook/cookbook.ts';
import { addToShoppingList, clearShoppingList, loadShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearPlan, fromRecipe, planDish } from '@/cook/weekPlan.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { appNow } from '@/lib/time.ts';
import { ShoppingScreen } from '@/screens/cook/ShoppingScreen.tsx';

import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const items = () => shoppingStore.get().items;
const idOf = (t: string) => {
  const found = items().find((i) => i.text === t);
  if (!found) throw new Error(`no ${t}`);
  return found.id;
};

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await clearShoppingList(null, { erase: false });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
});

describe('Shopping list (Stage 18)', () => {
  it('starts empty, with one way on that leads somewhere: recipes, or the cookbook once it has some', async () => {
    await render(<ShoppingScreen />);
    await flush();
    expect(screen.getByTestId('shopping-empty')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    // Nobody is sent to an empty cookbook.
    expect(screen.queryByTestId('shopping-cookbook')).toBeNull();
    await fireEvent.press(screen.getByTestId('shopping-find'));
    expect(router.push).toHaveBeenCalledWith('/ideas');
    await act(async () => homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), cookbook: [{ slug: 'tacos', recipe: toCookbookRecipe(RECIPES[0]), saved: true, updatedAt: '2026-12-01T08:00:00.000Z' }] }, status: 'ready', loads: 1 }));
    await fireEvent.press(screen.getByTestId('shopping-cookbook'));
    expect(router.push).toHaveBeenCalledWith('/cookbook');
    await act(async () => homeDataStore.set({ server: null, status: 'idle', loads: 0 }));
  });

  it("adds what tonight's dinner takes, until it's on the list", async () => {
    const tacos = RECIPES.find((r) => r.meal === 'dinner')!;
    await planDish(appNow().date, appNow().date, 'dinner', fromRecipe(tacos));
    await render(<ShoppingScreen />);
    await flush();
    expect(text()).toContain(`Tonight it's ${tacos.name}, with ${tacos.ingredients.length} things to get.`);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('shopping-dinner'));
    await flush();
    expect(items().map((i) => i.dish)).toEqual(tacos.ingredients.map(() => tacos.name));
    expect(screen.queryByTestId('shopping-dinner')).toBeNull();
    expect(text()).not.toMatch(BANNED);
    await act(async () => clearPlan('user-1', { erase: true }));
  });

  it('sorts a recipe and typed items into aisles, each with its dish', async () => {
    await addToShoppingList(['2 tbsp pesto', '150 g chicken breast, sliced', '2 small flatbreads', '1 cup spinach'], 'Chicken pesto flatbread', 'cookbook');
    await render(<ShoppingScreen />);
    await flush();
    await fireEvent.changeText(screen.getByTestId('shopping-input'), 'Paper towels');
    await fireEvent.press(screen.getByTestId('shopping-add'));
    await flush();
    expect(screen.getByTestId('shopping-input').props.value).toBe('');
    expect(text()).toContain('5 to get');
    const order = ['Fruit and veg', 'Meat, fish and tofu', 'Bread and grains', 'Pantry', 'Everything else'].map((label) => text().indexOf(label));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(within(screen.getByTestId('shopping-aisle-produce')).getByText('For Chicken pesto flatbread')).toBeTruthy();
    expect(within(screen.getByTestId('shopping-aisle-other')).getByText('Paper towels')).toBeTruthy();
    expect(within(screen.getByTestId('shopping-aisle-other')).queryByText(/^For /)).toBeNull();
    expect(track).toHaveBeenCalledWith('shopping_added', { from: 'typed', count: 1 });
    expect(text()).not.toMatch(BANNED);
  });

  it('ticks items into the cart, celebrates the last one, and clears the cart', async () => {
    await addToShoppingList(['2 eggs', '1 cup rice'], 'Egg fried rice', 'chef');
    await render(<ShoppingScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId(`shopping-item-${idOf('2 eggs')}`));
    await flush();
    expect(text()).toContain('1 to get, 1 in the cart');
    expect(within(screen.getByTestId('shopping-cart')).getByText('2 eggs')).toBeTruthy();
    expect(screen.queryByTestId('shopping-all-done')).toBeNull();
    expect(screen.getByTestId('shopping-clear')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.press(screen.getByTestId(`shopping-item-${idOf('1 cup rice')}`));
    await flush();
    expect(screen.getByTestId('shopping-all-done')).toBeTruthy();
    expect(text()).toContain('All shopped! Time to cook.');
    expect(text()).toContain('All 2 in the cart');
    expect(track).toHaveBeenCalledWith('shopping_done', { items: 2 });

    await fireEvent.press(screen.getByTestId('shopping-clear'));
    await flush();
    expect(items()).toEqual([]);
    expect(screen.getByTestId('shopping-empty')).toBeTruthy();
  });

  it('takes an item off the list', async () => {
    await addToShoppingList(['Coffee', 'Bananas'], null, 'typed');
    await render(<ShoppingScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId(`shopping-remove-${idOf('Coffee')}`));
    await flush();
    expect(items().map((i) => i.text)).toEqual(['Bananas']);
  });

  it('shares what is still to get as text', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await addToShoppingList(['2 eggs', '1 cup spinach'], 'Spinach omelet', 'chef');
    await render(<ShoppingScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('shopping-share'));
    expect(share).toHaveBeenCalledWith({ message: 'Shopping list\n\nFruit and veg\n- 1 cup spinach\n\nDairy and eggs\n- 2 eggs' });
  });

  it("keeps each user's list on the phone, and forgets it when the account is deleted", async () => {
    await addToShoppingList(['2 eggs'], null, 'typed');
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/shopping/v1/user-1')) ?? '[]')).toHaveLength(1);

    sessionStore.set({ status: 'ready', userId: 'user-2', isGuest: false });
    await loadShoppingList();
    expect(items()).toEqual([]);

    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
    await loadShoppingList();
    expect(items().map((i) => i.text)).toEqual(['2 eggs']);

    await clearShoppingList('user-1', { erase: false }); // signed out: kept for next time
    expect(await AsyncStorage.getItem('net-ai/shopping/v1/user-1')).not.toBeNull();
    await clearShoppingList('user-1', { erase: true }); // account deleted
    expect(await AsyncStorage.getItem('net-ai/shopping/v1/user-1')).toBeNull();
  });
});
