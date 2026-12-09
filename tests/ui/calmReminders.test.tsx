// Stage 45: with numbers off, reminders stay plain. The coach's nudges talk
// grams, so they step aside until numbers are back.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationHandler: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
const bodies = () => schedule.mock.calls.map(([n]) => `${n.content.title ?? ''} ${n.content.body}`);

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, 7am in Chicago: every meal of the day still to come.
  jest.useFakeTimers({ now: new Date('2026-12-07T13:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile);
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T12:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [meal({ foodName: 'Greek yogurt', loggedAt: '2026-12-06T14:00:00.000Z' })],
    },
    status: 'ready',
    loads: 1,
  });
  await clearCalm('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('Reminders with numbers off (Stage 45)', () => {
  it('schedules the coach nudges with grams normally, and plain reminders once numbers are off', async () => {
    await act(async () => {
      await resyncReminders();
    });
    expect(bodies().length).toBeGreaterThan(0);
    expect(bodies().some((b) => /\d+g\b/.test(b))).toBe(true);

    schedule.mockClear();
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await act(async () => {
      await resyncReminders();
    });
    expect(bodies().length).toBeGreaterThan(0);
    expect(bodies().filter((b) => /\d+\s?g\b|\bcal/.test(b))).toEqual([]);
  });
});
