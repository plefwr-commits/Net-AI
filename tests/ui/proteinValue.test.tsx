// Stage 49: protein per dollar. The cheap protein shelf (ranked for how they
// eat, filters, a food's tip, setting your price, adding to the list, the top
// three at once), the price per 20 g of protein on Meal ideas, Cook this and
// Cart Run, the ways in, and that none of it is ever sent anywhere.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { dishValue, proteinShelf, shelfFood } from '@core/proteinValue.ts';
import { RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { addToShoppingList, clearShoppingList, loadShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { copy } from '@/copy/en-US.ts';
import { clearGrocery, groceryStore } from '@/grocery/grocery.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { deckStore } from '@/ideas/deck.ts';
import { requestMealIdeas } from '@/ideas/ideasApi.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { ShoppingScreen } from '@/screens/cook/ShoppingScreen.tsx';
import { CartRunScreen } from '@/screens/grocery/CartRunScreen.tsx';
import { CookCard, cookStore } from '@/screens/home/CookCard.tsx';
import { IdeasScreen } from '@/screens/ideas/IdeasScreen.tsx';
import { ProteinValueScreen } from '@/screens/value/ProteinValueScreen.tsx';
import { clearPrices, loadPrices, pricesStore, setPackPrice } from '@/value/prices.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/ideas/ideasApi.ts', () => ({ requestMealIdeas: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

const v = copy.value;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|cheat|guilt)\b/i;
const KEY = 'net-ai/prices/v1/user-1';

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await flush();
}

async function openShelf(who: Profile = profile) {
  await cacheProfile(who);
  await render(<ProteinValueScreen />);
  await flush();
}

/** The rows on screen, top to bottom, as shelf keys. */
const rows = () => screen.getAllByTestId(/^value-row-/).map((n) => String(n.props.testID).replace('value-row-', ''));
const listTexts = () => shoppingStore.get().items.map((i) => i.text);

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-07T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await clearShoppingList(null, { erase: false });
  await clearGrocery(null, { erase: false });
  await clearPrices(null, { erase: false });
  await loadShoppingList();
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  await setReduceMotion(false);
});

describe('The cheap protein shelf', () => {
  it('ranks every protein food, the best buy up top, with one amber button and nothing sent', async () => {
    await openShelf();
    const shelf = proteinShelf({ diet: 'any', avoid: [] });
    expect(rows()).toEqual(shelf.map((i) => i.key));
    expect(screen.getByTestId('value-best-name').props.children).toBe('Dried split peas');
    expect(screen.getByTestId('value-best-price').props.children).toBe('$0.24 per 20g protein');
    expect(text()).toContain('$5 buys 420g of protein');
    expect(screen.getByTestId('value-times').props.children).toBe('9x the protein per dollar of salmon fillet');
    // Medals for the top three, and the pack each price is for.
    expect(within(screen.getByTestId('value-row-split_peas')).getByText('#1')).toBeTruthy();
    expect(within(screen.getByTestId('value-row-lentils')).getByText('#3')).toBeTruthy();
    expect(text()).toContain('$1.69 for a 1 lb bag');
    expect(text()).toContain('$3.29 for a dozen');
    // Smart buys get their stamp; pricier foods are just a price.
    expect(screen.getByTestId('value-smart-lentils')).toBeTruthy();
    expect(screen.queryByTestId('value-smart-salmon')).toBeNull();
    expect(screen.getByTestId('value-price-shown-salmon').props.children).toBe('$2.20');
    expect(screen.getByTestId('value-note').props.children).toBe(v.note);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(track).not.toHaveBeenCalled();
  });

  it('follows how they eat, and filters by kind of food', async () => {
    await openShelf({ ...profile, diet: 'vegetarian', avoid: ['soy'] });
    expect(rows()).not.toContain('chicken_breast');
    expect(rows()).not.toContain('canned_tuna');
    expect(rows()).not.toContain('tofu');
    expect(rows()).toContain('eggs');
    expect(screen.queryByTestId('value-filter-meat')).toBeNull();
    expect(screen.queryByTestId('value-filter-seafood')).toBeNull();
    await press('value-filter-dairy');
    expect(screen.getByTestId('value-filter-dairy').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(rows().every((k) => shelfFood(k as never).group === 'dairy')).toBe(true);
    // A row keeps its place on the whole shelf.
    const rank = proteinShelf({ diet: 'vegetarian', avoid: ['soy'] }).findIndex((i) => i.key === 'milk') + 1;
    expect(within(screen.getByTestId('value-row-milk')).getByText(`#${rank}`)).toBeTruthy();
    await press('value-filter-all');
    expect(rows()).toContain('lentils');
  });

  it('opens a food for its tip, what $5 buys, your price and your list', async () => {
    await openShelf();
    await press('value-open-chicken_breast');
    expect(screen.getByTestId('value-open-chicken_breast').props.accessibilityState).toEqual(expect.objectContaining({ expanded: true }));
    const details = within(screen.getByTestId('value-details-chicken_breast'));
    expect(details.getByText(v.tips.chicken_breast)).toBeTruthy();
    expect(details.getByText('$5 buys 130g of protein')).toBeTruthy();
    expect(details.getByText('What you pay for 1 lb')).toBeTruthy();
    expect(screen.getByTestId('value-price-chicken_breast').props.value).toBe('3.99');

    // They pay less: every chicken price in the app follows.
    await fireEvent.changeText(screen.getByTestId('value-price-chicken_breast'), '2.49');
    await press('value-save-chicken_breast');
    expect(screen.getByTestId('value-saved-chicken_breast')).toBeTruthy();
    expect(screen.getByTestId('value-mine-chicken_breast')).toBeTruthy();
    expect(text()).toContain('$2.49 for 1 lb');
    expect(screen.getByTestId('value-price-shown-chicken_breast').props.children).toBe(`$${shelfFood('chicken_breast', { chicken_breast: 2.49 }).per20g.toFixed(2)}`);
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toEqual({ chicken_breast: 2.49 });
    // Cheaper now, it moves up the shelf. The stamp stays with the top three.
    expect(screen.getAllByTestId(/^value-smart-/)).toHaveLength(3);
    expect(screen.queryByTestId('value-smart-chicken_breast')).toBeNull();
    expect(rows().indexOf('chicken_breast')).toBeLessThan(rows().indexOf('pork_loin'));

    // Back to the typical price.
    await press('value-typical-chicken_breast');
    expect(screen.queryByTestId('value-mine-chicken_breast')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toEqual({});

    // Not a price: nothing to save.
    await fireEvent.changeText(screen.getByTestId('value-price-chicken_breast'), '0');
    expect(screen.getByTestId('value-save-chicken_breast').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    // Onto the list, once.
    await press('value-add-chicken_breast');
    expect(listTexts()).toEqual(['Chicken breast']);
    expect(track).toHaveBeenCalledWith('shopping_added', { from: 'value', count: 1 });
    expect(screen.getByTestId('value-listed-chicken_breast')).toBeTruthy();
    expect(screen.getByTestId('value-add-chicken_breast').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(track).toHaveBeenCalledTimes(1);
  });

  it('adds the top three at once, with a celebration, then opens the list', async () => {
    await addToShoppingList(['1 cup dried lentils'], 'Dal', 'cookbook');
    await openShelf();
    expect(screen.getByTestId('value-listed-lentils')).toBeTruthy();
    expect(text()).toContain('Add the top 3 to my list');
    await press('value-add-top');
    expect(listTexts()).toEqual(['1 cup dried lentils', 'Dried split peas', 'Vital wheat gluten']);
    expect(screen.getByTestId('value-added')).toBeTruthy();
    expect(text()).toContain('2 best buys on your list!');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('value-open-list');
    expect(router.push).toHaveBeenCalledWith('/shopping');
  });

  it('says so when nothing fits, and keeps prices per account until they are erased', async () => {
    await openShelf({ ...profile, diet: 'vegan', avoid: ['soy', 'nuts', 'gluten'], practices: ['paleo'] });
    expect(screen.getByTestId('value-none').props.children).toBe(v.none);
    expect(screen.queryByTestId('value-add-top')).toBeNull();

    await setPackPrice('eggs', 4.5);
    expect(JSON.parse((await AsyncStorage.getItem(KEY))!)).toEqual({ eggs: 4.5 });
    await clearPrices('user-1', { erase: false });
    expect(pricesStore.get().userId).toBeNull();
    await loadPrices();
    expect(pricesStore.get().prices).toEqual({ eggs: 4.5 });
    await clearPrices('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });
});

describe('Protein per dollar around the app', () => {
  const idea = (name: string, ingredients: string[], protein = 40) => ({
    name,
    hook: `${protein}g protein`,
    portion: '1 bowl',
    calories: 450,
    protein_g: protein,
    minutes: 15,
    ingredients,
    steps: ['Cook it.', 'Eat it.'],
  });

  it('Meal ideas: each card shows its price per 20g protein, and the best value gets a ribbon', async () => {
    await cacheProfile(profile);
    deckStore.set({ kind: 'pick' });
    (requestMealIdeas as jest.Mock).mockResolvedValue({
      status: 'ok',
      atMax: false,
      ideas: [
        idea('Salmon rice bowl', ['5 oz salmon fillet', '1 cup cooked rice', '1 cup broccoli']),
        idea('Lentil egg bowl', ['1 cup cooked lentils', '2 eggs', '1 cup spinach'], 30),
        idea('Mystery plate', ['6 oz bison', '1 cup farro', '1 cup kohlrabi']),
      ],
    });
    await render(<IdeasScreen />);
    // The way in, before dealing.
    await press('ideas-value-shelf');
    expect(router.push).toHaveBeenCalledWith('/protein-value');
    await press('deal-ideas');
    const salmon = dishValue({ ingredients: ['5 oz salmon fillet', '1 cup cooked rice', '1 cup broccoli'], proteinG: 40 });
    expect(within(screen.getByTestId('idea-card-value')).getByText(v.chipShort(salmon!.per20g))).toBeTruthy();
    expect(screen.queryByTestId('idea-card-best')).toBeNull();
    await press('idea-skip');
    await flush();
    expect(screen.getByTestId('idea-card-best')).toBeTruthy();
    expect(screen.getByTestId('idea-card-value').props.accessibilityLabel).toContain('a smart buy');
    await press('idea-skip');
    await flush();
    // Too much of it unknown: no price at all.
    expect(screen.queryByTestId('idea-card-value')).toBeNull();
    expect(text()).not.toMatch(BANNED);
  });

  it('Cook this: the recipe shows its price per 20g protein, with your prices', async () => {
    cookStore.set({ meal: 'dinner', offset: 0 });
    const prefs = { diet: 'any' as const, avoid: [], focus: null };
    await render(<CookCard mealNow="dinner" today="2026-12-07" cookedLately={0} prefs={prefs} onOpen={() => {}} />);
    await flush();
    const name = screen.getByTestId('cook-name').props.children as string;
    const recipe = RECIPES.find((r) => r.name === name)!;
    expect(within(screen.getByTestId('cook-value')).getByText(v.chipShort(dishValue(recipe)!.per20g))).toBeTruthy();
    // A price they set flows in.
    pricesStore.set({ userId: 'user-1', prices: { chicken_breast: 1.5, ground_turkey: 2.5, salmon: 5, shrimp: 4, ground_beef: 3, tofu: 1.5 } });
    await flush();
    const now = dishValue(recipe, pricesStore.get().prices)!;
    expect(within(screen.getByTestId('cook-value')).getByText(v.chipShort(now.per20g))).toBeTruthy();
  });

  it('Cart Run: protein foods show their price per 20g protein, and smart buys get a stamp', async () => {
    await addToShoppingList(['1 lb dried lentils', '1 cup spinach', '5 oz salmon fillet'], 'Week', 'cookbook');
    groceryStore.set({ userId: 'user-1', store: 'walmart', bestPace: null, runs: 0 });
    await render(<CartRunScreen />);
    await flush();
    expect(screen.getByTestId('cart-smart-buys')).toBeTruthy();
    expect(text()).toContain('1 smart buy on this run');
    await press('cart-value-shelf');
    expect(router.push).toHaveBeenCalledWith('/protein-value');

    await press('cart-start');
    // Aisle by aisle: spinach first, no price (not a protein food).
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Spinach');
    expect(screen.queryByTestId('cart-card-value')).toBeNull();
    expect(screen.queryByTestId('cart-smart-buy')).toBeNull();
    await press('cart-got');
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Salmon fillet');
    expect(within(screen.getByTestId('cart-card-value')).getByText(v.chip(2.2))).toBeTruthy();
    expect(screen.queryByTestId('cart-smart-buy')).toBeNull();
    await press('cart-got');
    expect(screen.getByTestId('cart-card-name').props.children).toBe('Dried lentils');
    expect(screen.getByTestId('cart-smart-buy')).toBeTruthy();
    expect(within(screen.getByTestId('cart-card-value')).getByText(v.chip(0.31))).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(track).not.toHaveBeenCalledWith(expect.stringMatching(/value|price/), expect.anything());
  });

  it('the shopping list has a way in', async () => {
    await render(<ShoppingScreen />);
    await flush();
    await press('shopping-value-shelf');
    expect(router.push).toHaveBeenCalledWith('/protein-value');
  });
});
