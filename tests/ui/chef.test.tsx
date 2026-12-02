import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { sessionStore } from '@/auth/session.ts';
import { dishesCookedStore, resetDishesCookedForTests , handsFreeStore } from '@/cook/chefStore.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { ChefScreen } from '@/screens/cook/ChefScreen.tsx';
import { useKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';

import { allText, countPrimaryButtons } from './helpers.ts';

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

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  resetDishesCookedForTests();
  handsFreeStore.set(false);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  onMade = jest.fn();
  chefSessionStore.set({ recipe, onMade });
});

afterEach(() => {
  jest.useRealTimers();
  chefSessionStore.set(null);
});

async function gatherAndStart() {
  await render(<ChefScreen />);
  for (const i of [0, 1, 2]) await fireEvent.press(screen.getByTestId(`chef-ingredient-${i}`));
  await fireEvent.press(screen.getByTestId('chef-start'));
}

describe('Chef mode', () => {
  it('starts by gathering: each ingredient ticks, and all of them say so', async () => {
    await render(<ChefScreen />);
    expect(screen.getByTestId('chef-name').props.children).toBe(recipe.name);
    expect(text()).toContain('42g protein');
    expect(text()).toContain('3 steps');
    expect(screen.getByTestId('chef-gathered').props.children).toBe('0 of 3 ready');
    await fireEvent.press(screen.getByTestId('chef-ingredient-1'));
    expect(screen.getByTestId('chef-ingredient-1').props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(screen.getByTestId('chef-gathered').props.children).toBe('1 of 3 ready');
    await fireEvent.press(screen.getByTestId('chef-ingredient-0'));
    await fireEvent.press(screen.getByTestId('chef-ingredient-2'));
    expect(screen.getByTestId('chef-gather-hint').props.children).toBe("Everything's here. Let's cook!");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('cooks one step at a time, cheering each one, and can go back', async () => {
    await gatherAndStart();
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 1 of 3');
    expect(screen.getByTestId('chef-step-text').props.children).toBe(recipe.steps[0]);
    expect(screen.queryByTestId('chef-cheer')).toBeNull();
    await fireEvent.press(screen.getByTestId('chef-next'));
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 2 of 3');
    expect(screen.getByTestId('chef-cheer').props.children).toBe('Nice work, chef!');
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
    expect(text()).toContain('Start 8:00 timer');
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
    expect(await AsyncStorage.getItem('net-ai/chef/v1/user-1')).toBe('1');
  });

  it('celebrates a new chef rank', async () => {
    await AsyncStorage.setItem('net-ai/chef/v1/user-1', '2');
    await gatherAndStart();
    await fireEvent.press(screen.getByTestId('chef-next'));
    await fireEvent.press(screen.getByTestId('chef-next'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('chef-next'));
    });
    expect(text()).toContain('New rank: Home cook!');
    expect(dishesCookedStore.get()).toBe(3);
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
