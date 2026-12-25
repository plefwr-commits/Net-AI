// Stage 40: Chef mode on the Lock Screen. Cooking starts a Live Activity on
// iPhone (a notification that stays put on Android), each step and timer
// change updates it, plating shows the dish, and closing Chef mode ends it.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { createCustomNotification, createLiveActivity } from 'expo-widgets';
import { Platform } from 'react-native';

import { sessionStore } from '@/auth/session.ts';
import { handsFreeStore } from '@/cook/chefStore.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { cookAlongLiveStore, cookAlongStore } from '@/cook/cookAlong.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { ChefScreen } from '@/screens/cook/ChefScreen.tsx';
import { COOK_ALONG_LINK, COOK_ALONG_NAME, COOK_ALONG_NOTIFICATION_ID, type CookProps } from '@/widget/cookShape.ts';
import { resetCookAlongSyncForTests, startCookAlongSync, syncCookAlong } from '@/widget/syncCookAlong.native.ts';

import { SwitchableServer, testOutbox } from './fixtures.ts';
import { countPrimaryButtons } from './helpers.ts';

jest.mock('expo-widgets', () => ({ createLiveActivity: jest.fn(), createCustomNotification: jest.fn() }));
jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));
jest.mock('@expo/ui/jetpack-compose', () => ({}));
jest.mock('@expo/ui/jetpack-compose/modifiers', () => ({}));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('alert-1')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));

const recipe = {
  name: 'Chicken pesto flatbread pizza',
  proteinG: 42,
  calories: 480,
  minutes: 15,
  ingredients: [],
  steps: ['Heat the oven to 425°F (220°C).', 'Spread pesto on the flatbread, then add chicken.', 'Bake 8 to 10 minutes, until bubbling, and slice.'],
};
const NOW = Date.parse('2026-12-08T18:00:00Z');

const activity = { update: jest.fn(() => Promise.resolve()), end: jest.fn(() => Promise.resolve()) };
const factory = { start: jest.fn(() => activity), getInstances: jest.fn((): unknown[] => []) };
const posted = { update: jest.fn(() => Promise.resolve()), cancel: jest.fn(() => Promise.resolve()) };
const notifications = { post: jest.fn(() => Promise.resolve(posted)), cancelAll: jest.fn(() => Promise.resolve()) };

const lastUpdate = (): CookProps => (activity.update.mock.calls.at(-1) as unknown as [CookProps])[0];
const lastStale = (): Date | undefined => (activity.update.mock.calls.at(-1) as unknown as [CookProps, Date | undefined])[1];

async function settle() {
  await act(async () => {
    await syncCookAlong();
  });
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'queueMicrotask'] });
  (createLiveActivity as jest.Mock).mockImplementation(() => factory);
  (createCustomNotification as jest.Mock).mockImplementation(() => notifications);
  factory.start.mockImplementation(() => activity);
  factory.getInstances.mockImplementation(() => []);
  notifications.post.mockImplementation(() => Promise.resolve(posted));
  resetCookAlongSyncForTests();
  cookAlongStore.set(null);
  await AsyncStorage.clear();
  handsFreeStore.set(false);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  chefSessionStore.set({ recipe, onMade: jest.fn() });
  startCookAlongSync();
});

afterEach(() => {
  resetCookAlongSyncForTests();
  cookAlongStore.set(null);
  chefSessionStore.set(null);
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Chef mode on the iPhone Lock Screen', () => {
  it('starts with the first step, and Chef mode says it is live', async () => {
    await render(<ChefScreen />);
    await settle();
    expect(createLiveActivity).toHaveBeenCalledWith(COOK_ALONG_NAME, expect.anything());
    expect(factory.start).toHaveBeenCalledTimes(1);
    const [props, link, stale] = factory.start.mock.calls[0] as unknown as [CookProps, string, Date | undefined];
    expect(props).toMatchObject({ phase: 'cook', dish: recipe.name, stepOf: 'Step 1 of 3', step: recipe.steps[0], protein: '+42g protein' });
    expect(link).toBe(COOK_ALONG_LINK);
    expect(stale).toBeUndefined();
    expect(screen.getByTestId('chef-live')).toBeTruthy();
    expect(screen.getByText(copy.cookAlong.liveIos)).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('follows each step and the timer: start, pause, +1 min, reset', async () => {
    await render(<ChefScreen />);
    await settle();
    await press('chef-next');
    expect(lastUpdate()).toMatchObject({ stepOf: 'Step 2 of 3', step: recipe.steps[1] });
    await press('chef-next');
    expect(lastUpdate()).toMatchObject({ stepOf: copy.cookAlong.lastStep, phase: 'cook' });
    const updates = activity.update.mock.calls.length;

    await press('chef-timer-start');
    expect(lastUpdate()).toMatchObject({ phase: 'running', badge: 'Timer', timerTo: NOW + 480_000 });
    expect(lastStale()).toEqual(new Date(NOW + 480_000));
    expect(activity.update).toHaveBeenCalledTimes(updates + 1);

    // The seconds aren't sent: the Lock Screen counts down by itself.
    await act(async () => {
      jest.advanceTimersByTime(5_000);
    });
    await settle();
    expect(activity.update).toHaveBeenCalledTimes(updates + 1);

    await press('chef-timer-pause');
    expect(lastUpdate()).toMatchObject({ phase: 'paused', timerShown: '7:55', badge: 'Paused' });
    expect(lastStale()).toBeUndefined();
    await press('chef-timer-add');
    expect(lastUpdate()).toMatchObject({ phase: 'running', timerTo: NOW + 5_000 + 535_000 });
    await press('chef-timer-reset');
    expect(lastUpdate()).toMatchObject({ phase: 'cook', badge: '' });
  });

  it("says Time's up when the timer ends", async () => {
    await render(<ChefScreen />);
    await settle();
    await press('chef-next');
    await press('chef-next');
    await press('chef-timer-start');
    await act(async () => {
      jest.advanceTimersByTime(481_000);
    });
    await settle();
    expect(screen.getByTestId('chef-timer-done')).toBeTruthy();
    expect(lastUpdate()).toMatchObject({ phase: 'timeUp', badge: "Time's up!" });
  });

  it('a timer started on one step stays with that step', async () => {
    await render(<ChefScreen />);
    await settle();
    await press('chef-next');
    await press('chef-next');
    await press('chef-timer-start');
    await press('chef-back');
    expect(lastUpdate()).toMatchObject({ stepOf: 'Step 2 of 3', phase: 'cook', timerTo: 0 });
    // It kept going, so it's there again when they come back to it.
    await press('chef-next');
    expect(lastUpdate()).toMatchObject({ phase: 'running', timerTo: NOW + 480_000 });
  });

  it('plated shows the dish, and closing Chef mode ends it', async () => {
    await render(<ChefScreen />);
    await settle();
    await press('chef-next');
    await press('chef-next');
    await press('chef-next');
    expect(screen.getByTestId('chef-plated')).toBeTruthy();
    expect(lastUpdate()).toMatchObject({ phase: 'plated', platedLine: 'Log it for +42g protein', fill: 1 });
    await press('chef-close');
    expect(activity.end).toHaveBeenCalledWith('immediate');
    expect(cookAlongLiveStore.get()).toBe(false);
  });

  it('ends when Chef mode goes away, and one left from a closed app on start', async () => {
    const view = await render(<ChefScreen />);
    await settle();
    await act(async () => {
      view.unmount();
    });
    await settle();
    expect(activity.end).toHaveBeenCalledWith('immediate');

    resetCookAlongSyncForTests();
    const old = { end: jest.fn(() => Promise.resolve()) };
    factory.getInstances.mockImplementation(() => [old]);
    startCookAlongSync();
    await settle();
    expect(old.end).toHaveBeenCalledWith('immediate');
  });

  it('with Live Activities turned off, Chef mode carries on without the pill', async () => {
    factory.start.mockImplementation(() => {
      throw new Error('Live Activities are disabled');
    });
    await render(<ChefScreen />);
    await settle();
    expect(screen.queryByTestId('chef-live')).toBeNull();
    await press('chef-next');
    expect(screen.getByTestId('chef-step-of').props.children).toBe('Step 2 of 3');
    // It tries again on the next change (Settings may have changed), with the new step.
    expect(factory.start.mock.calls.length).toBeGreaterThan(1);
    expect((factory.start.mock.calls.at(-1) as unknown as [CookProps])[0].stepOf).toBe('Step 2 of 3');
  });

  it('waits until the ingredients are gathered', async () => {
    chefSessionStore.set({ recipe: { ...recipe, ingredients: ['1 flatbread'] }, onMade: jest.fn() });
    await render(<ChefScreen />);
    await settle();
    expect(factory.start).not.toHaveBeenCalled();
    expect(screen.queryByTestId('chef-live')).toBeNull();
    await press('chef-start');
    expect(factory.start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('chef-live')).toBeTruthy();
  });
});

describe('Chef mode in the Android notifications', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });

  it('posts one notification that stays put, updates it, lets it go once plated, and cancels it on close', async () => {
    await render(<ChefScreen />);
    await settle();
    expect(createCustomNotification).toHaveBeenCalledWith(COOK_ALONG_NAME, expect.anything());
    expect(notifications.post).toHaveBeenCalledTimes(1);
    const [props, options] = notifications.post.mock.calls[0] as unknown as [CookProps, Record<string, unknown>];
    expect(props).toMatchObject({ stepOf: 'Step 1 of 3', dish: recipe.name });
    expect(options).toMatchObject({ id: COOK_ALONG_NOTIFICATION_ID, ongoing: true, url: COOK_ALONG_LINK, title: recipe.name, alertOnlyOnce: true });
    expect(screen.getByText(copy.cookAlong.liveAndroid)).toBeTruthy();

    await press('chef-next');
    await press('chef-next');
    await press('chef-timer-start');
    const [running] = posted.update.mock.calls.at(-1) as unknown as [CookProps];
    expect(running.timerLine).toMatch(/^Timer done at \d{1,2}:\d{2}(am|pm)$/);

    await press('chef-next');
    const [plated, platedOptions] = posted.update.mock.calls.at(-1) as unknown as [CookProps, Record<string, unknown>];
    expect(plated.phase).toBe('plated');
    expect(platedOptions).toMatchObject({ ongoing: false });
    await press('chef-close');
    expect(posted.cancel).toHaveBeenCalled();
    expect(factory.start).not.toHaveBeenCalled();
  });

  it('with notifications off, Chef mode carries on', async () => {
    notifications.post.mockImplementation(() => Promise.reject(new Error('Notifications are disabled')));
    await render(<ChefScreen />);
    await settle();
    expect(screen.queryByTestId('chef-live')).toBeNull();
  });
});
