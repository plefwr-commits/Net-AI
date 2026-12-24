// "Test this for 7 days": from a guess on "Why do I feel like this?", through a
// week of her own check-ins, to what those days say. It's kept on the phone:
// nothing is sent, nothing is counted, and a man's app doesn't change.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import { addDays } from '@core/days.ts';
import { type FeelGoodDay, type FeelLevel } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { testNoteId, type WeekTest } from '@core/weekTest.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { copy } from '@/copy/en-US.ts';
import { weekTestCopyEs } from '@/copy/es/weekTestCopy.ts';
import { weekTestCopy } from '@/copy/weekTestCopy.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeel, feelStore } from '@/feel/feel.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearKind } from '@/kind/kind.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { SevenDaysScreen } from '@/screens/why/SevenDaysScreen.tsx';
import { WhyScreen } from '@/screens/why/WhyScreen.tsx';
import { clearWeekTests, loadWeekTests, weekTestStore } from '@/why/weekTests.ts';
import { clearWhy, whyStore } from '@/why/why.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase.ts', () => ({ getSupabase: () => ({ rpc: mockRpc }) }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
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

const TODAY = '2026-11-30';
const KEY = 'net-ai/week-tests/v1/user-1';
const back = (n: number) => addDays(TODAY, -n);
const man = { ...profile, sex: 'male' as const };
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
const test = (over: Partial<WeekTest> = {}): WeekTest => ({ change: 'bedEarly', dim: 'energy', clue: 'night', asked: back(8), more: null, did: {}, remind: false, verdict: null, ...over });
const ALL = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [back(n), true]));
/** The 7 days that just ended, and the ones before she asked. */
const run = (during: number[], before: number[]) => [...during.map((e, i) => feel(i + 1, { energy: e as FeelLevel })), ...before.map((e, i) => feel(i + 9, { energy: e as FeelLevel }))];
const RISE = run([4, 4, 5, 3, 4, 4, 4], [2, 3, 2, 4, 2, 2, 3, 3, 2]);
const LITTLE = run([4, 3, 4, 3, 4, 3, 4], [3, 2, 4, 3, 3, 2, 4, 3]);
const LOW = run([2, 2, 1, 2, 3, 2, 2], [2, 2, 3, 2, 1, 2, 2, 2]);
const roughNight = feel(0, { sleep: 2, energy: 1 });
const lately = Array.from({ length: 12 }, (_, i) => feel(i + 1));
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const words = (id: string) => allText(screen.getByTestId(id)).join(' ').replace(/\u00a0/g, ' ');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skipp?ed|guilt|cheat|cures?|treats|calories?|weight|lbs?|kg|anemi[ac]|deficien\w+|disorder|depression|diagnos\w+|causes|fault of|fail\w*|prove[sn]?|proof)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function put(days: FeelGoodDay[], tests: WeekTest[] = []) {
  await act(async () => {
    feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days });
    weekTestStore.set({ userId: 'user-1', tests });
  });
}

const from = (params: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(params);

async function open(ui: ReactElement = <SevenDaysScreen />, who: typeof profile = profile) {
  await cacheProfile(who);
  const view = await render(ui);
  await flush();
  return view;
}

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

const stored = async (): Promise<WeekTest[]> => (JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{"tests":[]}') as { tests: WeekTest[] }).tests;

beforeEach(async () => {
  // Noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: emptyServerSnapshot('2026-11-30T17:59:00.000Z'), status: 'ready', loads: 1 });
  from({});
  jest.clearAllMocks();
});

afterEach(async () => {
  // Whatever she tests, nothing about it is sent or counted.
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/bedEarly|night|test|lab_|seven/i);
  expect(JSON.stringify(mockRpc.mock.calls)).not.toMatch(/bedEarly|week-test/i);
  from({});
  jest.useRealTimers();
  for (const clear of [clearFeelGood, clearCycle, clearKind, clearWhy, clearFeel, clearWeekTests]) await clear('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('from a guess', () => {
  it('sits on each guess a week can test, and opens with it', async () => {
    await put([roughNight, ...lately]);
    await open(<WhyScreen />);
    expect(words('why-test-night')).toContain('Test this for 7 days');
    await press('why-test-night');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/seven-days', params: { feel: 'energy', clue: 'night' } });
    expect(screen.queryByTestId('why-test-any')).toBeNull();
    // Nothing tested yet: there's no page of answers to open.
    expect(screen.queryByTestId('why-helps')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('starts from the feeling when no guess can be tested', async () => {
    await put([feel(0, { energy: 1 }), ...lately]);
    await open(<WhyScreen />);
    await press('why-test-any');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/seven-days', params: { feel: 'energy' } });
  });

  it('offers no test on several heavy days in a row: people to talk to come first', async () => {
    await put(Array.from({ length: 6 }, (_, n) => feel(n, { mood: 1, calm: 1 })));
    await open(<WhyScreen />);
    expect(screen.queryAllByTestId(/^why-test-/)).toHaveLength(0);
  });

  it('is one small change, and starts with a tap', async () => {
    from({ feel: 'energy', clue: 'night' });
    await put([roughNight, ...lately]);
    await open();
    expect(words('seven-days-title')).toBe('Test this for 7 days');
    expect(text()).toContain('Your guess: A rough night');
    expect(screen.getAllByTestId(/^seven-days-change-/).map((n) => n.props.testID)).toEqual(['seven-days-change-bedEarly', 'seven-days-change-phoneAway', 'seven-days-change-rest']);
    expect(screen.queryByTestId('seven-days-normal-first')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    await press('seven-days-change-phoneAway', 'seven-days-start');
    expect(words('seven-days-status')).toBe('Starts tonight');
    expect(await stored()).toEqual([test({ change: 'phoneAway', asked: TODAY })]);
    // Testing a guess is saying that it sounds right.
    expect(whyStore.get().votes).toEqual([{ date: TODAY, dim: 'energy', clue: 'night', yes: true }]);
  });

  it('says beforehand that a few normal days come first, and when her period may be in the way', async () => {
    from({ feel: 'mood' });
    await put([feel(0, { mood: 2 }), feel(1)]);
    await act(async () => cycleStore.set({ userId: 'user-1', on: true, cycleDays: 28, periodDays: 5, starts: [back(24)], symptoms: [], note: false }));
    await open();
    expect(words('seven-days-normal-first')).toContain('3 normal days');
    expect(words('seven-days-month-soon')).toContain('Your period may come during these 7 days');
    await press('seven-days-start');
    expect(words('seven-days-status')).toBe('First, a few normal days');
    expect(words('seven-days-normal')).toContain('3 more check-ins like always, and nothing to change yet.');
  });
});

describe('the 7 days', () => {
  const going = test({ asked: back(3), did: { [back(2)]: true } });
  const week = [feel(0), feel(1, { energy: 2 }), ...[2, 3, 4, 5, 6, 7].map((n) => feel(n))];

  it('shows each day with how it felt, and ticks one with a tap', async () => {
    await put(week, [going]);
    await open();
    expect(words('seven-days-status')).toBe('Day 3 of 7');
    const day = (n: number) => screen.getByTestId(`seven-days-day-${n}`).props as { accessibilityLabel: string; accessibilityState: { checked: boolean; disabled: boolean } };
    expect(day(1).accessibilityLabel).toBe('Saturday: Good, done');
    expect(day(2).accessibilityLabel).toMatch(/^Sunday: .+, not done$/);
    expect(day(5).accessibilityLabel).toBe('Wednesday: still to come, not done');
    expect(day(5).accessibilityState.disabled).toBe(true);
    await press('seven-days-day-2', 'seven-days-did');
    expect((await stored())[0].did).toEqual({ [back(2)]: true, [back(1)]: true, [TODAY]: true });
    await press('seven-days-did');
    expect((await stored())[0].did[TODAY]).toBe(false);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
  });

  it('ticks by itself what she already logged', async () => {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-31T18:00:00.000Z', recentMeals: [meal({ id: 'm1', loggedAt: '2026-11-30T14:00:00.000Z', proteinGPerServing: 30 })] },
      status: 'ready',
      loads: 1,
    });
    await put(week, [test({ change: 'proteinFirst', asked: back(3) })]);
    await open();
    expect(words('seven-days-did-logged')).toBe('Ticked for you, from what you logged.');
  });

  it('stops only after asking, and keeps no score of it', async () => {
    await put(week, [going]);
    await open();
    await press('seven-days-stop');
    await press('seven-days-stop-no');
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    await press('seven-days-stop', 'seven-days-stop-yes');
    expect(await stored()).toEqual([]);
    expect(words('seven-days-note')).toContain('Stopped.');
    expect(screen.queryByTestId('seven-days-past')).toBeNull();
  });

  it('is on "Why do I feel like this?" while it goes, one at a time', async () => {
    await put([roughNight, ...lately], [test({ asked: back(3) })]);
    await open(<WhyScreen />);
    expect(words('week-test-status')).toBe('Day 3 of 7');
    expect(words('why-testing-night')).toContain('You are testing this now');
    expect(screen.queryAllByTestId(/^why-test-(?!going)/)).toHaveLength(0);
  });

  it('is on Today under her answers, with the tick right there', async () => {
    await put(week, [going]);
    await open(<HomeScreen />);
    expect(words('week-test-status')).toBe('Day 3 of 7');
    await press('week-test-did');
    expect((await stored())[0].did[TODAY]).toBe(true);
    await press('week-test-open');
    expect(router.push).toHaveBeenCalledWith('/seven-days');
  });

  it('has its day on the Health tab', async () => {
    await put(week, [going]);
    await open(<HealthScreen />);
    expect(words('health-why')).toContain('Day 3 of 7: In bed 30 minutes earlier');
    expect(screen.queryByTestId('health-lab')).toBeNull();
    await press('health-why');
    expect(router.push).toHaveBeenCalledWith('/seven-days');
  });
});

describe('the answer', () => {
  it('waits for her on Today, before and after the check-in', async () => {
    await put(RISE, [test({ did: ALL })]);
    await open(<HomeScreen />);
    expect(words('week-test')).toContain('Your 7 days are done');
    await press('week-test-see');
    expect(router.push).toHaveBeenCalledWith('/seven-days');
  });

  it('says it looks like it helped, with her own days next to it', async () => {
    await put(RISE, [test({ did: ALL })]);
    await open();
    expect(words('seven-days-title')).toBe('Your 7 days are done');
    expect((await stored()).length).toBe(0);
    await press('seven-days-see');
    expect(words('seven-days-verdict')).toBe('Looks like it helped');
    expect(words('seven-days-said')).toBe('You had more energy on these days than on the days before. Worth keeping.');
    expect(screen.getByTestId('seven-days-chart').props.accessibilityLabel).toBe('Energy. The days before: 2.6 out of 5 on average. During the test: 4 out of 5 on average.');
    expect(screen.getByTestId('seven-days-bloom')).toBeTruthy();
    expect(screen.queryByTestId('seven-days-more')).toBeNull();
    expect(text()).toContain('Two things that go together are not always cause and effect.');
    expect((await stored())[0].verdict).toBe('helped');
    expect(text()).not.toMatch(BANNED);
    await press('seven-days-another');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/why', params: { feel: 'energy' } });
  });

  it('offers 7 more days when it was only a little better', async () => {
    await put(LITTLE, [test({ did: ALL })]);
    await open();
    await press('seven-days-see');
    expect(words('seven-days-verdict')).toBe('A little better');
    expect(screen.queryByTestId('seven-days-bloom')).toBeNull();
    await press('seven-days-more');
    expect(await stored()).toEqual([test({ did: ALL, more: TODAY })]);
    expect(words('seven-days-status')).toBe('Starts tonight');
  });

  it('says when nothing changed, and points to a doctor when most days are still low', async () => {
    await put(LOW, [test({ did: ALL, change: 'rest' })]);
    await open();
    await press('seven-days-see');
    expect(words('seven-days-verdict')).toBe('No clear difference');
    expect(words('seven-days-doctor')).toContain('You have been tired most days for two weeks or more.');
    expect(screen.getByTestId('seven-days-visit')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);
  });

  it('is on the guess the next time, and on the page of what she has tested', async () => {
    const done = test({ asked: back(30), verdict: 'helped' });
    await put([roughNight, ...lately], [done]);
    const why = await open(<WhyScreen />);
    expect(words('why-tested-night')).toBe('You tested this: In bed 30 minutes earlier. Looks like it helped.');
    expect(screen.getByTestId('why-test-night')).toBeTruthy();
    await press('why-helps');
    expect(router.push).toHaveBeenCalledWith('/seven-days');
    await why.unmount();
    await open();
    expect(words('seven-days-title')).toBe('What helps you');
    expect(words(`seven-days-past-${back(30)}`)).toContain('Looks like it helped, Oct 31');
  });

  it('keeps the experiments from the old lab in the same place', async () => {
    await put(lately, []);
    await act(async () => feelStore.set({ userId: 'user-1', checks: [], runs: [{ key: 'move_daily', start: back(30), seen: true }] }));
    await open();
    expect(words(`seven-days-lab-${back(30)}`)).toContain(copy.feel.experiments.move_daily.name);
  });
});

describe('on this phone only', () => {
  it('is read back for its own account, and erased with it', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ tests: [test({ did: ALL }), { change: 'fasting' }] }));
    await clearWeekTests(null, { erase: false });
    await act(async () => loadWeekTests());
    expect(weekTestStore.get()).toEqual({ userId: 'user-1', tests: [test({ did: ALL })] });
    await clearWeekTests('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("leaves a man's Health tab and Today as they were", async () => {
    await put([], [test({ asked: back(3) })]);
    const health = await open(<HealthScreen />, man);
    expect(screen.queryByTestId('health-why')).toBeNull();
    expect(screen.getByTestId('health-lab')).toBeTruthy();
    await health.unmount();
    await open(<HomeScreen />, man);
    expect(screen.queryByTestId('week-test')).toBeNull();
  });

  it('sends one quiet phone note a day, only when asked for, and it never says what it is about', async () => {
    const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
    const notes = () => schedule.mock.calls.map(([n]) => n as { identifier: string; content: { title: string; body: string } }).filter((n) => n.identifier.endsWith('-week'));
    const quiet = { ...profile, reminderEnabled: false };
    await put([2, 3, 4, 5, 6, 7].map((n) => feel(n)), [test({ asked: back(1) })]);
    await open(<SevenDaysScreen />, quiet);
    await act(async () => {
      await resyncReminders();
    });
    expect(notes()).toEqual([]);
    await press('seven-days-remind');
    await act(async () => {
      await resyncReminders();
    });
    expect((await stored())[0].remind).toBe(true);
    expect(notes().map((n) => n.identifier)).toContain(testNoteId(TODAY));
    for (const { content } of notes()) expect(`${content.title} ${content.body}`).not.toMatch(/bed|energy|night'?s|tired|test/i);
  });
});

describe('the words', () => {
  it('has the same changes in both languages, and never a word about eating less', () => {
    expect(Object.keys(weekTestCopyEs.changes)).toEqual(Object.keys(weekTestCopy.changes));
    const all = Object.values(weekTestCopy.changes).flatMap((c) => [c.title, c.line]);
    for (const line of all) expect(line).not.toMatch(BANNED);
    for (const line of all) expect(line).not.toMatch(/\b(avoid|cut|limit|no food|fast(ing)?|diet)\b/i);
  });
});
