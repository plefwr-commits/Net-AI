import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { missionFor, missionProgress } from '@core/dayCheckin.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCheckins } from '@/checkin/dayCheckin.ts';
import { clearHealth, connectHealth, disconnectHealth, healthStore, loadHealth, refreshHealth, sleepWindow, stepsWindow } from '@/health/health.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { DayCheckinScreen } from '@/screens/checkin/DayCheckinScreen.tsx';
import { HealthConnectCard } from '@/screens/health/HealthSync.tsx';
import { MissionCard } from '@/screens/home/MissionCard.tsx';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { healthKitMock, resetHealthKitMock } from './healthKitMock.ts';
import { allText, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const HK = jest.requireMock('@kingstinct/react-native-healthkit') as {
  requestAuthorization: jest.Mock;
  queryStatisticsForQuantity: jest.Mock;
  queryCategorySamples: jest.Mock;
};

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal)\b/i;
const TODAY = '2026-12-02';
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

/** Last night: 11pm to 6:12am asleep, with half an hour awake in bed that doesn't count. */
function night() {
  healthKitMock.sleep = [
    { startDate: at(1, 22, 30), endDate: at(2, 6, 42), value: 0 }, // in bed
    { startDate: at(1, 23), endDate: at(2, 2), value: 3 }, // core
    { startDate: at(2, 2), endDate: at(2, 2, 30), value: 2 }, // awake
    { startDate: at(2, 2, 30), endDate: at(2, 4), value: 4 }, // deep
    { startDate: at(2, 4), endDate: at(2, 6, 42), value: 5 }, // REM
    { startDate: at(2, 3), endDate: at(2, 3, 30), value: 1 }, // the phone too, overlapping
  ];
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-02T13:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  resetHealthKitMock();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile);
  await clearCheckins(null, { erase: false });
  await clearHealth(null, { erase: false });
  homeDataStore.set({ server: emptyServerSnapshot('2026-12-02T12:00:00.000Z'), status: 'ready', loads: 1 });
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Steps and sleep from Apple Health (Stage 26)', () => {
  it('reads from midnight for steps and from 6pm the night before for sleep', () => {
    const now = at(2, 7, 30);
    expect(stepsWindow(TODAY, now)).toEqual({ start: at(2, 0), end: now });
    expect(sleepWindow(TODAY, now)).toEqual({ start: at(1, 18), end: now });
    // A late check-in stops looking at 3pm.
    expect(sleepWindow(TODAY, at(2, 19))).toEqual({ start: at(1, 18), end: at(2, 15) });
  });

  it('does nothing on a phone without Apple Health', async () => {
    await loadHealth();
    expect(healthStore.get()).toMatchObject({ available: false, connected: false });
    await render(<HealthConnectCard date={TODAY} />);
    expect(screen.queryByTestId('health-connect')).toBeNull();
  });

  it('connects, reads steps and sleep (asleep time only), and remembers it', async () => {
    healthKitMock.available = true;
    healthKitMock.steps = 6214;
    night();
    expect(await connectHealth(TODAY)).toBe(true);
    expect(HK.requestAuthorization).toHaveBeenCalledWith({ toRead: ['HKQuantityTypeIdentifierStepCount', 'HKCategoryTypeIdentifierSleepAnalysis'] });
    expect(track).toHaveBeenCalledWith('health_connected', { source: 'apple' });
    // 11pm to 2am and 2:30 to 6:42: 7h 12m.
    expect(healthStore.get()).toMatchObject({ connected: true, steps: { date: TODAY, count: 6214 }, sleep: { date: TODAY, minutes: 432 } });

    // Read moments ago: not again, unless forced or later.
    healthKitMock.steps = 7000;
    await refreshHealth(TODAY);
    expect(healthStore.get().steps?.count).toBe(6214);
    await refreshHealth(TODAY, { now: new Date(Date.now() + 60_000) });
    expect(healthStore.get().steps?.count).toBe(7000);

    // Still connected next time the app opens.
    await clearHealth(null, { erase: false });
    await loadHealth();
    expect(healthStore.get().connected).toBe(true);

    disconnectHealth();
    expect(healthStore.get()).toMatchObject({ connected: false, steps: null, sleep: null });
    await clearHealth(null, { erase: false });
    await loadHealth();
    expect(healthStore.get().connected).toBe(false);
  });

  it('stays off when the phone says no', async () => {
    healthKitMock.available = true;
    healthKitMock.allow = false;
    expect(await connectHealth(TODAY)).toBe(false);
    expect(healthStore.get().connected).toBe(false);
    expect(track).not.toHaveBeenCalledWith('health_connected', expect.anything());
  });

  it('a nap is not a night', async () => {
    healthKitMock.available = true;
    healthKitMock.sleep = [{ startDate: at(2, 5), endDate: at(2, 5, 40), value: 3 }];
    await connectHealth(TODAY);
    expect(healthStore.get().sleep).toBeNull();
  });

  it('the connect card connects with a "Synced!" and the numbers', async () => {
    healthKitMock.available = true;
    healthKitMock.steps = 6214;
    night();
    await render(<HealthConnectCard date={TODAY} />);
    await flush();
    expect(text()).toContain('Let your phone do the counting');
    expect(text()).toContain('Apple Health');
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('health-connect-button'));
    await flush();
    expect(screen.getByTestId('health-connect-title').props.children).toBe('Synced!');
    expect(text()).toContain('6,214 steps today');
    expect(text()).toContain('7h 12m of sleep');
  });

  it('the connect card asks again when nothing was allowed', async () => {
    healthKitMock.available = true;
    healthKitMock.allow = false;
    await render(<HealthConnectCard date={TODAY} />);
    await flush();
    await fireEvent.press(screen.getByTestId('health-connect-button'));
    await flush();
    expect(text()).toContain('Nothing came through yet. You can allow it in Apple Health and try again.');
    expect(text()).toContain('Try again');
  });

  it("fills the check-in hours from last night's sleep", async () => {
    healthKitMock.available = true;
    night();
    await connectHealth(TODAY);
    await render(<DayCheckinScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('gm-mood-4'));
    await flush();
    expect(screen.getByTestId('gm-hours').props.children).toBe('7');
    expect(text()).toContain('From Apple Health');
    expect(text()).toContain('You slept 7h 12m');
    expect(screen.getByTestId('gm-verdict').props.children).toBe('Right in the sweet spot!');
    // Still theirs to change.
    await fireEvent.press(screen.getByTestId('gm-more'));
    expect(screen.getByTestId('gm-hours').props.children).toBe('7.5');
  });

  it('"Fill it in from my phone" connects right from the check-in', async () => {
    healthKitMock.available = true;
    night();
    await render(<DayCheckinScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('gm-mood-4'));
    await flush();
    expect(screen.getByTestId('gm-hours').props.children).toBe('8');
    await fireEvent.press(screen.getByTestId('gm-health-fill'));
    await flush();
    await flush();
    expect(screen.getByTestId('gm-hours').props.children).toBe('7');
    expect(text()).toContain('You slept 7h 12m');
  });

  it("counts the mission's steps live and finishes them at the target", async () => {
    const mission = missionFor({ dayType: 'full', age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 420, sleepIdeal: 8 });
    const items = (steps: number) => missionProgress({ mission, stepsDone: false, moveMinutesToday: 0, proteinToday: 0, stepsToday: steps });
    await render(<MissionCard date={TODAY} mission={mission} items={items(2500)} moveMinutes={0} proteinG={0} stepsToday={2500} />);
    expect(screen.getByTestId('mission-steps-badge')).toBeTruthy();
    expect(text()).toContain('2,500 of 10,000 steps');
    expect(text()).toContain('7,500 more to finish');
    expect(text()).not.toMatch(BANNED);
    await render(<MissionCard date={TODAY} mission={mission} items={items(10_400)} moveMinutes={0} proteinG={0} stepsToday={10_400} />);
    expect(text()).toContain('Counted for you. Steps done!');
    expect(screen.getByTestId('mission-steps').props.accessibilityState).toEqual({ checked: true });
  });

  it('celebrates the steps finishing while Home is open', async () => {
    const mission = missionFor({ dayType: 'full', age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 420, sleepIdeal: 8 });
    const items = (steps: number) => missionProgress({ mission, stepsDone: false, moveMinutesToday: 0, proteinToday: 0, stepsToday: steps });
    const view = await render(<MissionCard date={TODAY} mission={mission} items={items(9000)} moveMinutes={0} proteinG={0} stepsToday={9000} />);
    expect(track).not.toHaveBeenCalledWith('health_steps_done', expect.anything());
    await view.rerender(<MissionCard date={TODAY} mission={mission} items={items(10_050)} moveMinutes={0} proteinG={0} stepsToday={10_050} />);
    expect(track).toHaveBeenCalledWith('health_steps_done', { day: 'full' });
  });
});

describe('Health Connect on Android (Stage 26)', () => {
  function androidSource(mock: Record<string, unknown>) {
    let source: typeof import('@/health/healthSource.android.ts').healthSource | null = null;
    jest.isolateModules(() => {
      jest.doMock('react-native-health-connect', () => ({
        SdkAvailabilityStatus: { SDK_UNAVAILABLE: 1, SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2, SDK_AVAILABLE: 3 },
        SleepStageType: { UNKNOWN: 0, AWAKE: 1, SLEEPING: 2, OUT_OF_BED: 3, LIGHT: 4, DEEP: 5, REM: 6 },
        getSdkStatus: jest.fn(async () => 3),
        initialize: jest.fn(async () => true),
        ...mock,
      }));
      source = require('@/health/healthSource.android.ts').healthSource;
    });
    return source!;
  }

  it('reads steps and only the asleep stages of a session', async () => {
    const source = androidSource({
      requestPermission: jest.fn(async () => [{ accessType: 'read', recordType: 'Steps' }]),
      aggregateRecord: jest.fn(async () => ({ COUNT_TOTAL: 5432.4 })),
      readRecords: jest.fn(async () => ({
        records: [
          {
            startTime: '2026-12-02T05:00:00.000Z',
            endTime: '2026-12-02T12:00:00.000Z',
            stages: [
              { startTime: '2026-12-02T05:00:00.000Z', endTime: '2026-12-02T08:00:00.000Z', stage: 4 },
              { startTime: '2026-12-02T08:00:00.000Z', endTime: '2026-12-02T08:30:00.000Z', stage: 1 },
              { startTime: '2026-12-02T08:30:00.000Z', endTime: '2026-12-02T12:00:00.000Z', stage: 5 },
            ],
          },
          // A session without stages counts whole.
          { startTime: '2026-12-02T16:00:00.000Z', endTime: '2026-12-02T16:20:00.000Z' },
        ],
      })),
    });
    expect(source.kind).toBe('google');
    expect(await source.available()).toBe(true);
    expect(await source.connect()).toBe(true);
    expect(await source.steps(new Date(0), new Date())).toBe(5432);
    const spans = await source.sleep(new Date(0), new Date());
    expect(spans?.map((s) => (s.end - s.start) / 60_000)).toEqual([180, 210, 20]);
  });

  it('is off when Health Connect is not on the phone', async () => {
    const source = androidSource({ getSdkStatus: jest.fn(async () => 1) });
    expect(await source.available()).toBe(false);
    expect(await source.connect()).toBe(false);
    expect(await source.steps(new Date(0), new Date())).toBeNull();
  });
});
