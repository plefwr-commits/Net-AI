// Better help 1: the quiet phone note before a likely period, from the switch on
// the cycle page to the phone's own list. Off until asked for, worked out from
// dates that never leave the phone, and never counted.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { monthNoteId } from '@core/cycle.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { clearCycle, type CycleData, cycleStore } from '@/cycle/cycle.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { CycleScreen } from '@/screens/cycle/CycleScreen.tsx';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';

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
const permission = Notifications.getPermissionsAsync as jest.Mock;
const NOTE = /-note$/;
const notes = () => schedule.mock.calls.map(([n]) => n).filter((n) => NOTE.test(n.identifier));

async function put(over: Partial<CycleData>) {
  // Day 20 of 28 on 2026-12-07: the next period is likely on the 16th.
  await act(async () => cycleStore.set({ userId: 'user-1', on: true, cycleDays: 28, periodDays: 5, starts: ['2026-11-18'], symptoms: [], note: true, ...over }));
}

async function sync() {
  schedule.mockClear();
  await act(async () => {
    await resyncReminders();
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, 7am in Chicago: every meal of the day still to come.
  jest.useFakeTimers({ now: new Date('2026-12-07T13:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile({ ...profile, reminderEnabled: false });
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T12:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [],
    },
    status: 'ready',
    loads: 1,
  });
  await clearCycle('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('The quiet note before a likely period (Better help 1)', () => {
  it('goes on the phone two days before, only when asked for, with meal reminders off', async () => {
    await put({ note: false });
    await sync();
    expect(schedule).not.toHaveBeenCalled();
    await put({});
    await sync();
    expect(notes().map((n) => n.identifier)).toEqual([monthNoteId('2026-12-14')]);
    expect(notes()[0].content).toEqual({ title: copy.cycle.noteTitle, body: copy.cycle.noteBody });
    expect(notes()[0].trigger.date.toISOString()).toBe('2026-12-14T16:00:00.000Z');
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(track).not.toHaveBeenCalled();
  });

  it('has nothing to say while a period is late, the mode is off, or they are pregnant or breastfeeding', async () => {
    await put({ starts: ['2026-11-05'] });
    await sync();
    expect(notes()).toEqual([]);
    await put({ on: false });
    await sync();
    expect(notes()).toEqual([]);
    await put({});
    await cacheProfile({ ...profile, reminderEnabled: false, goal: 'maintain', pregnantOrBreastfeeding: true });
    await sync();
    expect(notes()).toEqual([]);
  });

  it('is switched on from the cycle page, and says so when the phone blocks notes', async () => {
    await put({ note: false });
    await render(<CycleScreen />);
    expect(screen.getByTestId('cycle-note-toggle').props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(screen.getByTestId('cycle-note-toggle'));
    await act(async () => {
      await resyncReminders();
    });
    expect(cycleStore.get().note).toBe(true);
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/cycle/v1/user-1')) ?? '{}').note).toBe(true);
    expect(notes().length).toBeGreaterThan(0);
    expect(screen.queryByTestId('cycle-note-blocked')).toBeNull();

    await fireEvent.press(screen.getByTestId('cycle-note-toggle'));
    permission.mockResolvedValue({ granted: false, canAskAgain: false });
    await fireEvent.press(screen.getByTestId('cycle-note-toggle'));
    await act(async () => {
      await resyncReminders();
    });
    expect(screen.getByTestId('cycle-note-blocked')).toBeTruthy();
    permission.mockResolvedValue({ granted: true, canAskAgain: true });
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/cycle|period|note/i);
  });
});
