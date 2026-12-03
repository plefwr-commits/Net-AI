import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { missionFor, missionProgress } from '@core/dayCheckin.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { checkinStore, clearCheckins } from '@/checkin/dayCheckin.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { DayCheckinScreen } from '@/screens/checkin/DayCheckinScreen.tsx';
import { MissionCard } from '@/screens/home/MissionCard.tsx';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal)\b/i;
const TODAY = '2026-12-02';

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, 7am in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T13:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile); // born 1996, protein 112g
  await clearCheckins(null, { erase: false });
  homeDataStore.set({ server: emptyServerSnapshot('2026-12-02T12:00:00.000Z'), status: 'ready', loads: 1 });
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('The good morning check-in (Stage 23)', () => {
  it('asks how you slept, how long, shows your charge, and sets up a full day', async () => {
    await render(<DayCheckinScreen />);
    await flush();
    expect(text()).toContain('How did you sleep?');
    expect(screen.getByTestId('gm-mood-line').props.children).toBe('Tap the one that fits');
    await fireEvent.press(screen.getByTestId('gm-mood-5'));
    expect(text()).toContain('How many hours?');
    expect(text()).toContain('Feeling: Amazing');
    expect(screen.getByTestId('gm-sweet-hit')).toBeTruthy();
    expect(screen.getByTestId('gm-hours').props.children).toBe('8');
    expect(screen.getByTestId('gm-sweet-spot').props.children).toBe('Your sweet spot: 7 to 9 hours');
    expect(screen.getByTestId('gm-verdict').props.children).toBe('Right in the sweet spot!');
    await fireEvent.press(screen.getByTestId('gm-less'));
    await fireEvent.press(screen.getByTestId('gm-less'));
    await fireEvent.press(screen.getByTestId('gm-less'));
    expect(screen.getByTestId('gm-hours').props.children).toBe('6.5');
    expect(screen.getByTestId('gm-verdict').props.children).toBe('Just under your sweet spot.');
    expect(screen.queryByTestId('gm-sweet-hit')).toBeNull();
    await fireEvent.press(screen.getByTestId('gm-more'));
    await fireEvent.press(screen.getByTestId('gm-more'));
    await fireEvent.press(screen.getByTestId('gm-next'));
    expect(screen.getByTestId('gm-charge').props.accessibilityLabel).toBe('Your charge: 100%');
    expect(screen.getByTestId('gm-charge-tier').props.children).toBe('Fully charged');
    expect(text()).toContain('Day 1 of your check-in streak');
    await fireEvent.press(screen.getByTestId('gm-next'));
    expect(text()).toContain('Pick your day');
    expect(screen.getByTestId('gm-day-full-recommended')).toBeTruthy();
    expect(text()).toContain('10,000 steps');
    expect(text()).toContain('30 min Power Up');
    expect(text()).toContain('112g protein');
    expect(text()).toContain('Lights out by 11pm');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('gm-lock'));
    await flush();
    expect(screen.getByTestId('gm-set')).toBeTruthy();
    expect(text()).toContain("Full day. Let's go!");
    expect(screen.getByTestId('gm-set-streak')).toBeTruthy();
    expect(checkinStore.get().days[TODAY]).toEqual(expect.objectContaining({ quality: 5, hours: 7.5, dayType: 'full', stepsDone: false }));
    expect(track).toHaveBeenCalledWith('day_checkin_done', { day: 'full', hours: 7.5, quality: 5 });
    await fireEvent.press(screen.getByTestId('gm-log'));
    expect(router.replace).toHaveBeenCalledWith('/log');
  });

  it('after a short, rough night recommends rest, and a light day can still be picked', async () => {
    const { useLocalSearchParams } = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
    useLocalSearchParams.mockReturnValue({ quality: '1' });
    await render(<DayCheckinScreen />);
    await flush();
    expect(text()).toContain('How many hours?'); // the mood came from Home
    for (let i = 0; i < 10; i++) await fireEvent.press(screen.getByTestId('gm-less')); // 3 hours
    expect(screen.getByTestId('gm-verdict').props.children).toBe("Short night. Today's plan will go easy on you.");
    await fireEvent.press(screen.getByTestId('gm-next'));
    expect(screen.getByTestId('gm-charge-tier').props.children).toBe('Running low');
    await fireEvent.press(screen.getByTestId('gm-next'));
    expect(screen.getByTestId('gm-day-rest-recommended')).toBeTruthy();
    expect(text()).toContain('10 min stretch');
    expect(text()).toContain('112g protein'); // rest days keep the full protein
    await fireEvent.press(screen.getByTestId('gm-day-light'));
    await fireEvent.press(screen.getByTestId('gm-lock'));
    await flush();
    expect(checkinStore.get().days[TODAY]?.dayType).toBe('light');
    expect(text()).toContain('Light day. Smooth and steady.');
    useLocalSearchParams.mockReturnValue({});
  });

  it("tracks Home's mission and celebrates it complete", async () => {
    const mission = missionFor({ dayType: 'full', age: 30, gentle: false, proteinTargetG: 112, wakeMinutes: 420, sleepIdeal: 8 });
    const items = (steps: boolean) => missionProgress({ mission, stepsDone: steps, moveMinutesToday: 30, proteinToday: 120 });
    await render(<MissionCard date={TODAY} mission={mission} items={items(false)} moveMinutes={30} proteinG={120} />);
    expect(screen.getByTestId('mission-title').props.children).toBe("Today's mission: Full day");
    expect(text()).toContain('2 of 3');
    expect(text()).toContain('Tap when you hit them');
    await act(async () => {
      checkinStore.set({ userId: 'user-1', days: { [TODAY]: { date: TODAY, quality: 4, hours: 8, dayType: 'full', wakeMinutes: 420, stepsDone: false } } });
    });
    await fireEvent.press(screen.getByTestId('mission-steps'));
    await flush();
    expect(checkinStore.get().days[TODAY]?.stepsDone).toBe(true);
    await render(<MissionCard date={TODAY} mission={mission} items={items(true)} moveMinutes={30} proteinG={120} />);
    expect(screen.getByTestId('mission-title').props.children).toBe('Mission complete!');
  });
});
