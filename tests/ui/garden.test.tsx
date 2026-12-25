import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import { plantsAndFiber } from '@core/plants.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { GardenScreen } from '@/screens/garden/GardenScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories?|cal)\b/i;

// Wednesday 2026-12-09, noon in Chicago. The week started Monday 2026-12-07.
const NOW = new Date('2026-12-09T18:00:00Z');

const thisWeek: MealRecord[] = [
  meal({ foodName: 'Oatmeal with blueberries', loggedAt: '2026-12-07T15:00:00.000Z' }),
  meal({ foodName: 'Burrito bowl', loggedAt: '2026-12-08T18:00:00.000Z', plants: ['black beans', 'corn', 'brown rice', 'avocado'], fiberGPerServing: 14 }),
  meal({ foodName: 'Lentil soup', loggedAt: '2026-12-09T16:00:00.000Z', fiberGPerServing: 8 }),
  meal({ foodName: 'Apple', loggedAt: '2026-12-09T17:00:00.000Z' }),
  meal({ foodName: 'Grilled chicken', loggedAt: '2026-12-09T17:30:00.000Z' }),
];
const lastWeek: MealRecord[] = [
  meal({ foodName: 'Kale salad with chickpeas and walnuts', loggedAt: '2026-12-02T18:00:00.000Z' }),
  meal({ foodName: 'Banana', loggedAt: '2026-12-03T14:00:00.000Z' }),
];

function serve(meals: MealRecord[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-09T17:59:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

async function flush() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

async function open(who: Profile = profile) {
  await cacheProfile(who);
  await render(<GardenScreen />);
  await flush();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
  await AsyncStorage.clear();
  await clearShoppingList(null, { erase: false });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  serve([...thisWeek, ...lastWeek]);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('Plant garden (Stage 43)', () => {
  it('grows a flower for each different plant this week, and counts them by group', async () => {
    await open();
    expect(track).toHaveBeenCalledWith('garden_opened');
    expect(screen.getByTestId('garden-title')).toBeTruthy();
    // oats, blueberry, black beans, corn, brown rice, avocado, lentils, apple
    expect(text()).toContain('8 | plants');
    expect(text()).toContain('22 more for a full bloom.');
    expect(within(screen.getByTestId('garden-stage')).getByText('Seeds')).toBeTruthy();
    for (const key of ['oats', 'blueberry', 'black beans', 'corn', 'brown rice', 'avocado', 'lentils', 'apple']) {
      expect(screen.getByTestId(`garden-flower-${key}`)).toBeTruthy();
    }
    // Last week's plants and a meal with no plants grow nothing this week.
    expect(screen.queryByTestId('garden-flower-kale')).toBeNull();
    expect(screen.queryByTestId('garden-flower-banana')).toBeNull();
    expect(screen.getAllByLabelText('An empty plot')).toHaveLength(22);
    expect(screen.getByTestId('garden-group-beans').props.accessibilityLabel).toBe('Beans and lentils, 2');
    expect(screen.getByTestId('garden-group-grains').props.accessibilityLabel).toBe('Grains, 3');
    expect(screen.getByTestId('garden-group-nuts').props.accessibilityLabel).toBe('Nuts and seeds, 0');
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('tells when each plant was first had, and how often', async () => {
    serve([...thisWeek, meal({ foodName: 'Overnight oats', loggedAt: '2026-12-08T14:00:00.000Z' }), ...lastWeek]);
    await open();
    expect(screen.queryByTestId('garden-detail')).toBeNull();
    await fireEvent.press(screen.getByTestId('garden-flower-oats'));
    expect(text()).toContain('First this week: Monday, in Oatmeal with blueberries');
    expect(text()).toContain('In 2 meals this week');
    expect(screen.getByTestId('garden-flower-oats').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await fireEvent.press(screen.getByTestId('garden-detail-close'));
    expect(screen.queryByTestId('garden-detail')).toBeNull();
  });

  it("shows today's fiber, where it came from, and the target from the body's needs", async () => {
    await open();
    const apple = plantsAndFiber('Apple').fiberG;
    const line = allText(screen.getByTestId('garden-fiber-line')).join('');
    expect(line).toMatch(new RegExp(`^${Math.round(8 + apple)}g of \\d+g$`));
    const fiber = within(screen.getByTestId('garden-fiber'));
    expect(fiber.getByText('Lentil soup')).toBeTruthy();
    expect(fiber.getByText('8g')).toBeTruthy();
    expect(fiber.getByText('Apple')).toBeTruthy();
    // Yesterday's bowl and today's chicken bring nothing today.
    expect(fiber.queryByText('Burrito bowl')).toBeNull();
    expect(fiber.queryByText('Grilled chicken')).toBeNull();
  });

  it('says the target was hit, and gives pregnancy at least 28g', async () => {
    serve([meal({ foodName: 'Lentil soup', loggedAt: '2026-12-09T16:00:00.000Z', fiberGPerServing: 20, servings: 2 })]);
    await open({ ...profile, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(allText(screen.getByTestId('garden-fiber-line')).join('')).toMatch(/^Target hit: 40g of (2[89]|3\d)g$/);
  });

  it('suggests easy plants not had yet, and puts one on the shopping list', async () => {
    await open();
    const adds = screen.getAllByTestId(/^garden-add-[a-z ]+$/);
    expect(adds).toHaveLength(3);
    const keys = adds.map((a) => String(a.props.testID).replace('garden-add-', ''));
    for (const key of keys) expect(['oats', 'blueberry', 'black beans', 'corn', 'brown rice', 'avocado', 'lentils', 'apple']).not.toContain(key);
    await fireEvent.press(screen.getByTestId(`garden-add-${keys[0]}-list`));
    await flush();
    expect(shoppingStore.get().items).toHaveLength(1);
    expect(track).toHaveBeenCalledWith('shopping_added', { from: 'garden', count: 1 });
    expect(screen.queryByTestId(`garden-add-${keys[0]}-list`)).toBeNull();
    expect(within(screen.getByTestId(`garden-add-${keys[0]}`)).getByLabelText('On your list')).toBeTruthy();
  });

  it('never suggests a plant the person avoids', async () => {
    serve([]);
    for (let day = 0; day < 10; day += 1) {
      jest.setSystemTime(new Date(NOW.getTime() + day * 86_400_000));
      await open({ ...profile, avoid: ['nuts', 'soy'] });
      for (const key of ['almond', 'walnut', 'edamame']) expect(screen.queryByTestId(`garden-add-${key}`)).toBeNull();
      screen.unmount();
    }
  });

  it('shows the past weeks that had plants, and says when this one is the best', async () => {
    await open();
    const past = within(screen.getByTestId('garden-past'));
    expect(past.getByText('Week of Nov 30')).toBeTruthy();
    // Nothing planted, so nothing to show: never a row of zeros.
    expect(past.queryByText('Week of Nov 23')).toBeNull();
    expect(past.queryByText('Week of Nov 16')).toBeNull();
    expect(past.getByText('Best lately: 8 plants')).toBeTruthy();
    expect(past.queryByText('Best')).toBeNull();
  });

  it('marks one best week, the newest, when some tie', async () => {
    serve(['2026-12-03', '2026-11-24', '2026-11-17'].map((day) => meal({ foodName: 'Apple and walnuts', loggedAt: `${day}T18:00:00.000Z` })));
    await open();
    const past = within(screen.getByTestId('garden-past'));
    expect(past.getAllByText(/^Week of /)).toHaveLength(3);
    expect(past.getAllByText('Best')).toHaveLength(1);
    expect(past.queryByText(/^Best lately/)).toBeNull();
  });

  it('starts as seeds with a friendly line when nothing is planted', async () => {
    serve([]);
    await open();
    expect(text()).toContain('Nothing planted yet this week. Your first plant grows the first flower.');
    expect(screen.getAllByLabelText('An empty plot')).toHaveLength(30);
    expect(text()).toContain('Beans, oats, berries, pears and whole grains bring the most.');
  });

  it('reaches full bloom, and keeps growing bonus flowers', async () => {
    const lots = [
      'apple', 'banana', 'pear', 'mango', 'kiwi', 'blueberry', 'raspberry', 'spinach', 'kale', 'broccoli', 'carrot', 'tomato', 'cucumber', 'onion', 'garlic', 'bell pepper',
      'mushroom', 'sweet potato', 'black beans', 'chickpeas', 'lentils', 'edamame', 'oats', 'quinoa', 'brown rice', 'almond', 'walnut', 'chia', 'flax', 'ginger', 'cilantro', 'basil',
    ];
    serve(lots.map((key, i) => meal({ foodName: key, loggedAt: `2026-12-0${7 + (i % 3)}T15:${String(i).padStart(2, '0')}:00.000Z`, plants: [key] })));
    await open();
    const flowers = screen.getAllByTestId(/^garden-flower-/);
    expect(flowers.length).toBeGreaterThanOrEqual(31);
    expect(within(screen.getByTestId('garden-stage')).getByText('Full bloom')).toBeTruthy();
    expect(text()).toContain('Full bloom. Every plant from here is a bonus flower.');
    expect(screen.queryAllByLabelText('An empty plot')).toHaveLength(0);
  });

  it('goes back', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('garden-back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('grows and sways with motion on, and stops cleanly', async () => {
    await setReduceMotion(false);
    await open();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByTestId('garden-flower-oats')).toBeTruthy();
    screen.unmount();
    await setReduceMotion(true);
  }, 15_000);
});
