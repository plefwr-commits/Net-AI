import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { handsFreeStore } from '@/cook/chefStore.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { ChefScreen } from '@/screens/cook/ChefScreen.tsx';
import { profileStore } from '@/profile/profile.ts';
import { useKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';

import { duration } from '@/theme/tokens.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('alert-1')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

const recipe = {
  name: 'Chicken pesto flatbread pizza',
  emoji: '🍕',
  proteinG: 42,
  calories: 480,
  minutes: 15,
  ingredients: ['1 high-protein flatbread', '3 oz cooked chicken', '2 tbsp pesto'],
  steps: ['Heat the oven to 425°F (220°C).', 'Spread pesto on the flatbread, then add chicken.', 'Bake 8 to 10 minutes, until bubbling, and slice.'],
};

let onMade: jest.Mock;
let outbox: Outbox;
const cookOps = () => outbox.ops().flatMap((op) => (op.kind === 'cookbook_cook' ? [op.cook] : []));
const putOps = () => outbox.ops().flatMap((op) => (op.kind === 'cookbook_put' ? [op.entry] : []));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  handsFreeStore.set(false);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  onMade = jest.fn();
  chefSessionStore.set({ recipe, onMade });
  profileStore.set(profile);
});

afterEach(() => {
  jest.useRealTimers();
  chefSessionStore.set(null);
  profileStore.set(null);
});

/** The step as it reads, its gold parts and all. */
const stepText = () => inOrder(screen.getByTestId('chef-step-text'));

/** Everything a node says, in the order it's read, with plain spaces and without its icons. */
function inOrder(node: { children: unknown[] }): string {
  return node.children.map((c) => (typeof c === 'string' ? c : inOrder(c as { children: unknown[] }))).join('').replace(/\u00a0/g, ' ').replace(/[\ue000-\uf8ff]|[\u{f0000}-\u{ffffd}]/gu, '');
}

async function gatherAndStart() {
  await render(<ChefScreen />);
  for (const i of [0, 1, 2]) await fireEvent.press(screen.getByTestId(`chef-ingredient-${i}`));
  await fireEvent.press(screen.getByTestId('chef-start'));
}

describe('Chef mode', () => {
  it('starts by gathering: each ingredient ticks, and all of them say so', async () => {
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-name').props.children).toBe(recipe.name);
    expect(screen.getByTestId('chef-facts').props.children).toBe('42g protein, 15 min, 480 cal, 3 steps');
    expect(screen.getByTestId('chef-gathered').props.children).toBe('0 of 3 ready');
    await fireEvent.press(screen.getByTestId('chef-ingredient-1'));
    expect(screen.getByTestId('chef-ingredient-1').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(screen.getByTestId('chef-gathered').props.children).toBe('1 of 3 ready');
    await fireEvent.press(screen.getByTestId('chef-ingredient-0'));
    await fireEvent.press(screen.getByTestId('chef-ingredient-2'));
    expect(screen.getByTestId('chef-gather-hint').props.children).toBe("Everything's here. Let's cook!");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('drops each ticked ingredient into the bowl, and takes an unticked one out', async () => {
    await render(<ChefScreen />);
    const inBowl = () => screen.queryAllByTestId(/^bowl-/, { includeHiddenElements: true }).map((n) => n.props.testID);
    expect(inBowl()).toEqual([]);
    await fireEvent.press(screen.getByTestId('chef-ingredient-0'));
    await fireEvent.press(screen.getByTestId('chef-ingredient-1'));
    expect(inBowl().sort()).toEqual(['bowl-drumstick', 'bowl-roll']);
    await fireEvent.press(screen.getByTestId('chef-ingredient-0'));
    expect(inBowl()).toEqual(['bowl-drumstick']);
  });

  it('hides calories when they chose protein only, and with Numbers off', async () => {
    profileStore.set({ ...profile, calorieView: 'protein_only' });
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-facts').props.children).toBe('42g protein, 15 min, 3 steps');
    await act(async () => {
      profileStore.set(profile);
      calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] });
    });
    expect(screen.getByTestId('chef-facts').props.children).toBe('42g protein, 15 min, 3 steps');
    await act(async () => clearCalm('user-1', { erase: true }));
  });

  it('cooks one step at a time, cheering each one, and can go back', async () => {
    await gatherAndStart();
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 1 of 3');
    expect(stepText()).toBe(recipe.steps[0]);
    expect(screen.getByTestId('chef-step-next').props.children).toBe(`Next: ${recipe.steps[1]}`);
    expect(screen.getByTestId('step-scene-oven', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('chef-cheer')).toBeNull();
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 2 of 3');
    expect(screen.getByTestId('chef-cheer').props.children).toBe('Nice work, chef!');
    expect(screen.getByTestId('step-scene-build', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chef-back'));
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 1 of 3');
    await fireEvent.press(screen.getByTestId('chef-back'));
    expect(screen.getByTestId('chef-gathered')).toBeTruthy(); // back to the ingredients, still ticked
    expect(screen.getByTestId('chef-gathered').props.children).toBe('3 of 3 ready');
  });

  it('times a step that names a time, by the clock, with pause and +1 min', async () => {
    await gatherAndStart();
    expect(screen.queryByTestId('chef-timer')).toBeNull(); // "Heat the oven" names no time
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('8:00');
    expect(screen.getByTestId('chef-timer-start').props.accessibilityLabel).toBe('Start 8:00 timer');
    expect(screen.queryByTestId('chef-step-next')).toBeNull(); // the last one
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    await fireEvent.press(screen.getByTestId('chef-timer-start'));
    await act(async () => {
      jest.advanceTimersByTime(61_000);
    });
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('6:59');
    await fireEvent.press(screen.getByTestId('chef-timer-pause'));
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('6:59');
    await fireEvent.press(screen.getByTestId('chef-timer-resume'));
    await fireEvent.press(screen.getByTestId('chef-timer-add'));
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('7:59');
    await act(async () => {
      jest.advanceTimersByTime(8 * 60_000);
    });
    expect(screen.getByTestId('chef-timer-done').props.children).toBe("Time's up! Check it.");
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('0:00');
  });

  it('keeps a timer going when they move on, shows it there, and says when it is up', async () => {
    const steps = ['Simmer the lentils 20 minutes.', 'Chop the onion.', 'Fry the onion for 5 minutes.', 'Serve it.'];
    chefSessionStore.set({ recipe: { ...recipe, ingredients: [], steps }, onMade });
    await render(<ChefScreen />);
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
    await fireEvent.press(screen.getByTestId('chef-timer-start'));
    expect(screen.queryByTestId('chef-other-timer-0')).toBeNull(); // it's the one showing
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.queryByTestId('chef-timer')).toBeNull();
    await act(async () => jest.advanceTimersByTime(60_000));
    expect(inOrder(screen.getByTestId('chef-other-timer-0'))).toBe('Step 1: 19:00');
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled(); // the alert still waits for it

    // A second one, on its own step, doesn't touch the first.
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-timer-start'));
    await act(async () => jest.advanceTimersByTime(5 * 60_000));
    expect(screen.getByTestId('chef-timer-done')).toBeTruthy();
    expect(inOrder(screen.getByTestId('chef-other-timer-0'))).toBe('Step 1: 14:00');
    await act(async () => jest.advanceTimersByTime(14 * 60_000));
    expect(inOrder(screen.getByTestId('chef-other-timer-0'))).toBe("Step 1: time's up!");

    // A tap goes back to it; resetting it puts it away.
    await fireEvent.press(screen.getByTestId('chef-other-timer-0'));
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 1 of 4');
    expect(screen.getByTestId('chef-timer-done')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('chef-timer-reset'));
    expect(screen.getByTestId('chef-timer-time').props.children).toBe('20:00');
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.queryByTestId('chef-other-timer-0')).toBeNull();
    expect(text()).not.toMatch(BANNED);
  });

  it('lets every timer go once the dish is plated', async () => {
    chefSessionStore.set({ recipe: { ...recipe, ingredients: [], steps: ['Bake 10 minutes.', 'Serve it.'] }, onMade });
    await render(<ChefScreen />);
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-timer-start'));
    });
    await fireEvent.press(screen.getByTestId('chef-next'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-next'));
    });
    expect(screen.getByTestId('chef-plated')).toBeTruthy();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('alert-1');
  });

  it('brings the dish out under the lid, and names it once the lid is off', async () => {
    await setReduceMotion(false);
    jest.useFakeTimers();
    chefSessionStore.set({ recipe: { ...recipe, ingredients: [], steps: ['Serve it.'] }, onMade });
    await render(<ChefScreen />);
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.getByTestId('lid', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('chef-done')).toBeNull();
    expect(screen.getByTestId('chef-log')).toBeTruthy(); // nobody has to wait for it
    for (let hop = 0; hop < 3; hop++) await act(async () => jest.advanceTimersByTimeAsync(duration.platedHop));
    expect(screen.getByTestId('chef-done')).toBeTruthy();
  });

  it('plates up with the dish number and chef rank, then logs it the way the opener does', async () => {
    await gatherAndStart();
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.getByTestId('chef-next')).toBeTruthy();
    expect(text()).toContain('Plate it up!');
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-next'));
    });
    expect(screen.getByTestId('chef-done').props.children).toBe('Chef mode: complete!');
    expect(screen.getByTestId('chef-dish-number').props.children).toBe('Dish number 1 cooked');
    expect(text()).toContain('Rookie');
    expect(text()).toContain('2 more dishes to Home cook');
    expect(screen.getByTestId('chef-protein').props.children).toBe('Log it for +42g protein today');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(text()).toContain('I made it! Log it');
    await fireEvent.press(screen.getByTestId('chef-log'));
    expect(onMade).toHaveBeenCalledTimes(1);
    expect(router.back).toHaveBeenCalled();
    expect(chefSessionStore.get()).toBeNull();
    expect(cookOps()).toEqual([expect.objectContaining({ slug: 'chicken-pesto-flatbread-pizza', recipe: expect.objectContaining({ name: recipe.name, steps: recipe.steps }) })]);
  });

  it('celebrates a new chef rank', async () => {
    const past = (id: string) => ({ id, slug: 'greek-yogurt-bowl', cookedAt: '2026-11-20T18:00:00.000Z' });
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot(new Date().toISOString()),
        cookbook: [{ slug: 'greek-yogurt-bowl', recipe: { ...recipe, name: 'Greek yogurt bowl' }, saved: false, updatedAt: '2026-11-20T18:00:00.000Z' }],
        cookbookCooks: [past('c1'), past('c2')],
      },
      status: 'ready',
      loads: 1,
    });
    await gatherAndStart();
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-next'));
    });
    expect(text()).toContain('New rank: Home cook!');
    expect(text()).toContain('Dish number 3 cooked');
  });

  it('goes Home after logging when the opener asks (a meal idea)', async () => {
    chefSessionStore.set({ recipe: { ...recipe, ingredients: [] }, onMade, homeAfter: true });
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-step-of')).toBeTruthy(); // no ingredients: straight to the steps
    for (let i = 0; i < 2; i++) await fireEvent.press(screen.getByTestId('chef-next'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-next'));
    });
    await fireEvent.press(screen.getByTestId('chef-log'));
    expect(onMade).toHaveBeenCalled();
    expect(router.dismissTo).toHaveBeenCalledWith('/home');
  });

  it('closes without logging', async () => {
    await render(<ChefScreen />);
    await fireEvent.press(screen.getByTestId('chef-close'));
    expect(onMade).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalled();
  });
});

describe('Chef mode in a real kitchen (Stage 17)', () => {
  it('keeps the screen awake while cooking', async () => {
    await render(<ChefScreen />);
    expect(useKeepAwake).toHaveBeenCalled();
  });

  it('reads each step aloud when Read aloud is on, and remembers it', async () => {
    await gatherAndStart();
    expect(Speech.speak).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-hands-free'));
    });
    expect(screen.getByTestId('chef-hands-free').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(Speech.speak).toHaveBeenLastCalledWith(recipe.steps[0], expect.objectContaining({ language: 'en-US' }));
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(Speech.speak).toHaveBeenLastCalledWith(recipe.steps[1], expect.anything());
    expect(await AsyncStorage.getItem('net-ai/chef/hands-free/v1')).toBe('1');
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-hands-free'));
    });
    expect(Speech.stop).toHaveBeenCalled();
  });

  it('sets an alert for when a timer ends, in case the phone is locked, and cancels it on pause', async () => {
    await gatherAndStart();
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-timer-start'));
    });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: { title: "Time's up!", body: recipe.steps[2] },
      trigger: { type: 'timeInterval', seconds: 480 },
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-timer-pause'));
    });
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('alert-1');
  });
});

describe('Your cookbook from Chef mode (Stage 17)', () => {
  it('saves the recipe with the heart, and takes it out again', async () => {
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-save').props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    await fireEvent.press(screen.getByTestId('chef-save'));
    expect(putOps()).toEqual([expect.objectContaining({ slug: 'chicken-pesto-flatbread-pizza', saved: true })]);
    expect(screen.getByTestId('chef-save').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    await fireEvent.press(screen.getByTestId('chef-save'));
    expect(putOps().map((e) => e.saved)).toEqual([true, false]);
  });

  it('offers to save it on the finish, and the dish is already in the cookbook as cooked', async () => {
    await gatherAndStart();
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    const heart = () => screen.getByTestId('chef-save-plated');
    expect(text()).toContain('Save recipe');
    expect(heart().props.accessibilityLabel).toBe('Save to your cookbook');
    await fireEvent.press(heart());
    expect(text()).toContain('Recipe saved');
    expect(heart().props.accessibilityLabel).toBe('Saved to your cookbook');
    expect(cookOps()).toHaveLength(1);
  });
});

describe('the shopping list from Chef mode (Stage 18)', () => {
  beforeEach(async () => {
    await clearShoppingList(null, { erase: false });
    await AsyncStorage.removeItem('net-ai/shopping/v1/user-1');
  });

  it("adds only the ingredients not ticked, for this dish, and opens the list", async () => {
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-shop')).toBeTruthy();
    expect(text()).toContain('Add them all to my shopping list');
    await fireEvent.press(screen.getByTestId('chef-ingredient-0'));
    expect(text()).toContain("Add the 2 you don't have to my list");
    await fireEvent.press(screen.getByTestId('chef-shop'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(shoppingStore.get().items.map((i) => [i.text, i.dish])).toEqual([
      ['3 oz cooked chicken', recipe.name],
      ['2 tbsp pesto', recipe.name],
    ]);
    expect(screen.getByTestId('chef-shopped')).toBeTruthy();
    expect(text()).toContain('Added 2 to your list');
    await fireEvent.press(screen.getByTestId('chef-shop-open'));
    expect(router.push).toHaveBeenCalledWith('/shopping');
  });

  it('offers nothing once everything is gathered', async () => {
    await render(<ChefScreen />);
    for (const i of [0, 1, 2]) await fireEvent.press(screen.getByTestId(`chef-ingredient-${i}`));
    expect(screen.queryByTestId('chef-shop')).toBeNull();
  });
});
