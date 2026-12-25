import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { setNumbersOff } from '@/calm/calm.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { clearKind } from '@/kind/kind.ts';
import { clearWeekTests } from '@/why/weekTests.ts';
import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { earlierLogStore, logMeal } from '@/meals/mealActions.ts';
import { getOutbox, setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { ProgressScreen } from '@/screens/progress/ProgressScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|cal|under your max)\b/i;

// Meals at noon in Chicago on each day given.
const on = (date: string, protein: number) =>
  meal({ caloriesPerServing: 600, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T18:00:00.000Z` });

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, 12pm in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile); // protein target 112g
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  earlierLogStore.set(null);
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

describe('Your progress', () => {
  it('shows the week from what Home already has: the sentence, the other numbers, the streak and the best day', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
        recentFrom: '2026-10-28T18:00:00.000Z',
        recentMeals: [on('2026-11-30', 120), on('2026-12-01', 60), on('2026-12-02', 130)],
        recentWorkouts: [workout({ id: 'w-1', date: '2026-12-01', minutes: 30 })],
        milestones: ['first_meal', 'first_protein_hit'],
      },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    expect(track).toHaveBeenCalledWith('progress_viewed');
    // The sentence says the days logged, so the numbers beside it don't.
    expect(screen.getByTestId('week-story-line').props.children).toBe('You logged 3 days, and each one counts.');
    expect(screen.getByTestId('week-story-days').props.accessibilityLabel).toBe('The days: Monday; Tuesday; Wednesday');
    expect(screen.queryByTestId('progress-days')).toBeNull();
    expect(screen.getByTestId('progress-protein').props.accessibilityLabel).toBe('Protein days: 2');
    expect(screen.getByTestId('progress-moved').props.accessibilityLabel).toBe('Active days: 1');
    expect(screen.queryByTestId('progress-swaps')).toBeNull(); // never a zero
    expect(screen.getByTestId('progress-streak').props.accessibilityLabel).toBe('Streak: 3 days. Your longest so far. 1 of 3 streak freezes');
    expect(screen.getByTestId('bar-2026-12-02').props.accessibilityLabel).toBe('Wednesday: 130g protein, target hit');
    expect(screen.getByTestId('bar-2026-12-01').props.accessibilityLabel).toBe('Tuesday: 60g protein');
    expect(screen.getByTestId('best-day').props.children).toBe('Best protein day: Wednesday, 130g');
    expect(text()).toContain('Target 112g');
    // Levels, badges and trophies are on their own page, one tap away.
    expect(screen.queryByTestId('badge-grid')).toBeNull();
    expect(screen.queryByTestId('progress-view-wins')).toBeNull();
    // 3 days: 20 + 10 each, plus 24 + 12 + 26 for protein = 152 XP, level 2.
    expect(allText(screen.getByTestId('rewards-entry')).join(' ')).toContain('Level 2');
  });

  it('never shows calories, and its one gold button is the next step', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentMeals: [on('2026-12-02', 40)] }, status: 'ready', loads: 1 });
    await render(<ProgressScreen />);
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('week-step-go')).toBeTruthy();
  });

  it('starts with what grows here and one way to begin, never zeros or locks', async () => {
    await render(<ProgressScreen />);
    expect(text()).toContain('Your story starts with one meal');
    expect(text()).toContain('A streak that forgives');
    expect(screen.queryByTestId('progress-days')).toBeNull();
    expect(screen.queryByTestId('badge-grid')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('progress-first-meal'));
    expect(router.push).toHaveBeenCalledWith('/log');
  });

  it('opens the view it was asked for, a tap picks another, and Rewards is one tap away', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentMeals: [on('2026-12-02', 40)] }, status: 'ready', loads: 1 });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ view: 'moves', at: '1' });
    await render(<ProgressScreen />);
    expect(screen.queryByTestId('progress-grid')).toBeNull();
    await fireEvent.press(screen.getByTestId('progress-view-week'));
    expect(screen.getByTestId('progress-grid')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rewards-entry'));
    expect(router.push).toHaveBeenCalledWith('/rewards');
  });
});

describe('Share your progress', () => {
  async function openShare() {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: [on('2026-11-30', 120), on('2026-12-02', 130)] },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('open-share'));
  }

  it('shows the card as it will be shared: level, streak, protein days, badges and the week, never calories', async () => {
    await openShare();
    const card = allText(screen.getByTestId('share-card')).join(' | ');
    expect(card).toContain('Level 2: Spark'); // 54 + 56 = 110 XP
    expect(card).toContain('1 badge'); // Protein peak, Bronze
    expect(card).toContain('1-day streak');
    expect(card).toContain('2 protein days');
    expect(card).not.toMatch(BANNED);
  });

  it('captures the card and opens the share sheet', async () => {
    await openShare();
    await act(async () => {
      await fireEvent.press(screen.getByTestId('share-now'));
    });
    expect(captureRef).toHaveBeenCalledWith(expect.anything(), { format: 'png', quality: 1, result: 'tmpfile' });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/card.png', expect.objectContaining({ mimeType: 'image/png' }));
    expect(track).toHaveBeenCalledWith('progress_shared');
  });

  it('says so plainly where sharing is not available', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await openShare();
    await act(async () => {
      await fireEvent.press(screen.getByTestId('share-now'));
    });
    expect(screen.getByTestId('share-result').props.children).toBe("Sharing isn't available here.");
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('opens any day of the last 4 weeks from the grid, with Add for the 6 days before today and never calories', async () => {
    const steak = on('2026-11-27', 70);
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: [steak, on('2026-11-20', 120)] },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    expect(screen.getByTestId('cell-2026-11-20').props.accessibilityLabel).toBe('Friday, November 20: protein target hit');
    expect(screen.getByTestId('cell-2026-11-27').props.accessibilityLabel).toBe('Friday, November 27: logged');
    expect(text()).toContain('Tap a day to see it, fix it, or add a meal you forgot.');

    // 12 days back: its story, no Add.
    await fireEvent.press(screen.getByTestId('cell-2026-11-20'));
    expect(screen.getByTestId('day-title').props.children).toBe('Friday, November 20');
    expect(screen.queryByTestId('day-add')).toBeNull();
    expect(track).toHaveBeenCalledWith('day_orb_opened', { today: false, from: 'progress' });
    await fireEvent.press(screen.getByTestId('day-close'));

    // 5 days back: Add, and its meal can be fixed. Never a calorie.
    await fireEvent.press(screen.getByTestId('cell-2026-11-27'));
    expect(screen.getByTestId(`day-meal-${steak.id}`).props.accessibilityLabel).toBe(`${steak.foodName}, 70g protein`);
    await fireEvent.press(screen.getByTestId(`day-meal-${steak.id}`));
    expect(screen.getByTestId('portion-sheet')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('portion-done'));
    await fireEvent.press(screen.getByTestId('day-add'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/log', params: { day: '2026-11-27' } });
    expect(screen.queryByTestId('day-sheet')).toBeNull();
  });

  it('opens the day again, with the meal marked, when a forgotten meal lands on it', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z' }, status: 'ready', loads: 1 });
    await render(<ProgressScreen />);
    let added: ReturnType<typeof logMeal> = null;
    await act(async () => {
      added = logMeal(
        { foodName: 'Tuna wrap', portion: '1 wrap', servings: 1, caloriesPerServing: 420, proteinGPerServing: 38, isEstimate: false, source: 'manual' },
        { day: '2026-11-29', atMs: Date.parse('2026-11-29T18:30:00.000Z') },
      );
    });
    expect(screen.getByTestId('day-title').props.children).toBe('Sunday, November 29');
    expect(screen.getByTestId(`day-meal-${added!.id}`)).toBeTruthy();
    expect(text()).toContain('Just added');
    expect(screen.getByTestId('cell-2026-11-29').props.accessibilityLabel).toBe('Sunday, November 29: logged');
    await fireEvent.press(screen.getByTestId('day-close'));
    expect(earlierLogStore.get()).toBeNull();
  });

  it('shows Your moves: minutes this week, the week streak, personal bests, never calories', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
        recentFrom: '2026-10-28T18:00:00.000Z',
        recentWorkouts: [
          workout({ id: 'w-1', date: '2026-11-25', minutes: 30 }),
          workout({ id: 'w-2', date: '2026-11-30', minutes: 30 }),
          workout({ id: 'w-3', date: '2026-12-01', minutes: 45, activity: 'strength', intensity: 'hard' }),
        ],
        workoutDays: [{ date: '2026-09-01', count: 1, minutes: 40, longest: 40 }],
      },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(screen.getByTestId('moves-minutes').props.children).toBe('75 min');
    expect(screen.getByTestId('moves-vs-last').props.children).toBe('+45 min on last week');
    expect(screen.getByTestId('moves-streak').props.accessibilityLabel).toBe('2-week streak');
    expect(screen.getByTestId('moves-day-2026-12-01').props.accessibilityLabel).toBe('Tuesday: 45 min');
    // Bests: the 45-minute session this week is new; the 40 from September isn't the best anymore.
    expect(text()).toContain('Personal bests');
    expect(screen.getByTestId('best-longest-new')).toBeTruthy();
    expect(text()).toContain('2 times'); // best week
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('logs one of your workouts again in one tap, and opens Power Up', async () => {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentWorkouts: [workout({ id: 'w-1', date: '2026-11-30', minutes: 30 })] },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(text()).toContain('Run, 30 min');
    await fireEvent.press(screen.getByTestId('repeat-run-30-moderate'));
    expect(screen.getByTestId('repeat-run-30-moderate-done').props.children).toBe('Logged!');
    const inserted = getOutbox()!.ops().filter((op) => op.kind === 'workout_insert');
    expect(inserted).toEqual([expect.objectContaining({ workout: expect.objectContaining({ activity: 'run', minutes: 30, intensity: 'moderate', date: '2026-12-02' }) })]);
    expect(screen.getByTestId('moves-minutes').props.children).toBe('60 min');
    await fireEvent.press(screen.getByTestId('moves-power-up'));
    expect(router.push).toHaveBeenCalledWith('/workout');
  });

  it('shows pace and distance bests from described Power Ups, in your units (Stage 13)', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
        recentFrom: '2026-10-28T18:00:00.000Z',
        recentWorkouts: [workout({ id: 'w-1', date: '2026-12-01', minutes: 28, distanceKm: 5 })],
        distanceWorkouts: [
          { id: 'w-old', date: '2026-06-01', activity: 'run', minutes: 62, distanceKm: 10 },
          { id: 'w-1', date: '2026-12-01', activity: 'run', minutes: 28, distanceKm: 5 },
          { id: 'w-ride', date: '2026-07-04', activity: 'bike', minutes: 60, distanceKm: 30 },
        ],
      },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(text()).toContain('Pace and distance bests');
    // The 5k this week is the fastest run (5:36 /km, 9:01 /mi), so it's new; the 10k from June is still the farthest.
    expect(text()).toContain('Farthest 6.2 mi · Fastest 9:01 /mi');
    expect(screen.getByTestId('distance-best-run-new')).toBeTruthy();
    expect(text()).toContain('Farthest 18.6 mi · Fastest 18.6 mph');
    expect(screen.queryByTestId('distance-best-bike-new')).toBeNull();
    expect(text()).not.toMatch(BANNED);
  });

  it('says how to set pace and distance bests before there are any', async () => {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentWorkouts: [workout({ id: 'w-1', date: '2026-11-30', minutes: 30 })] },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(screen.getByTestId('distance-bests-hint').props.children).toBe('Describe a Power Up with a distance, like "ran 5k in 28 min", to set these.');
  });

  it('starts kind with no Power Ups yet', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentMeals: [on('2026-12-02', 40)] }, status: 'ready', loads: 1 });
    await render(<ProgressScreen />);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(screen.getByTestId('moves-empty').props.children).toBe('Your first Power Up sets your first personal best.');
    expect(screen.getByTestId('moves-streak').props.accessibilityLabel).toBe('Power Up this week to start a streak');
  });
});

describe('How your week went', () => {
  const FEEL = 'net-ai/feel-good/v1/user-1';
  const TESTS = 'net-ai/week-tests/v1/user-1';
  const KIND = 'net-ai/kind/v1/user-1';
  const day = (back: number) => new Date(Date.parse('2026-12-02T12:00:00Z') - back * 86_400_000).toISOString().slice(0, 10);
  const felt = (now: number[], before: number[] = [], dim = 'energy') =>
    [...now, ...before].map((v, i) => ({ date: day(i), sleep: 3, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${day(i)}T14:00:00.000Z`, [dim]: v }));
  const put = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

  const clear = async () => {
    await Promise.all([clearFeelGood('user-1', { erase: true }), clearKind('user-1', { erase: true }), clearWeekTests('user-1', { erase: true })]);
    await AsyncStorage.clear();
  };
  beforeEach(async () => {
    await clear();
    await cacheProfile(profile);
  });
  afterEach(() => act(clear));

  async function open(meals = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((b) => on(day(b), 60)), workouts: ReturnType<typeof workout>[] = []) {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    await screen.findByTestId('week-story-line');
  }
  const line = () => screen.getByTestId('week-story-line').props.children;
  const step = () => screen.getByTestId('week-step-title').props.children;

  it('says a feeling that went up, with her own answers under it', async () => {
    await put(FEEL, { on: null, topics: [], asked: true, days: felt([4, 4, 3, 4, 5], [2, 2, 3, 2, 3, 2, 2]).map((d, i) => (i > 4 ? { ...d, date: day(i + 2) } : d)) });
    await open();
    expect(line()).toBe('You had more energy than the week before.');
    expect(screen.getByTestId('week-story-more').props.children).toBe('4 out of 5 on your check-ins, up from 2.3.');
    expect(screen.getByTestId('week-story-days').props.accessibilityLabel).toBe('The days: Saturday, Great; Sunday, Good; Monday, Okay; Tuesday, Good; Wednesday, Good');
    expect(text()).not.toMatch(BANNED);
  });

  it('meets a heavy week with "Why do I feel like this?" and a way to support, and counts neither', async () => {
    await put(FEEL, { on: null, topics: [], asked: true, days: felt([2, 2, 1, 2, 2], [], 'mood') });
    await open();
    expect(line()).toBe('It was a heavy week, and you still took care of yourself every day.');
    await fireEvent.press(screen.getByTestId('week-step-go'));
    expect(router.push).toHaveBeenCalledWith('/why');
    await fireEvent.press(screen.getByTestId('week-step-support'));
    expect(router.push).toHaveBeenCalledWith('/support');
    expect((track as jest.Mock).mock.calls).toEqual([['progress_viewed']]);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('brings a finished 7-day test forward', async () => {
    await put(FEEL, { on: null, topics: [], asked: true, days: felt(Array.from({ length: 14 }, () => 3)) });
    await put(TESTS, { tests: [{ change: 'bedEarly', dim: 'energy', clue: 'night', asked: day(9), more: null, did: {}, remind: false, verdict: null }] });
    await open();
    expect(step()).toBe('Your 7 days are done');
    await fireEvent.press(screen.getByTestId('week-step-go'));
    expect(router.push).toHaveBeenCalledWith('/seven-days');
  });

  it('puts the chart under a sentence about protein, once', async () => {
    await open([0, 1, 2, 4, 5].map((b) => on(day(b), 120)).concat([8, 9, 11].map((b) => on(day(b), 60))));
    expect(line()).toBe('You hit your protein on 5 of the last 7 days.');
    expect(screen.getByTestId('week-story-more').props.children).toBe('5 more days than the week before.');
    expect(screen.getAllByTestId(`bar-${day(0)}`)).toHaveLength(1);
    expect(screen.getByTestId('best-day')).toBeTruthy();
    expect(text()).not.toContain('Protein each day');
    expect(screen.queryByTestId('progress-protein')).toBeNull();
  });

  it('never says a protein number with numbers off', async () => {
    await act(async () => setNumbersOff(true, 'settings'));
    await open([0, 1, 2, 4, 5].map((b) => on(day(b), 120)));
    expect(line()).toBe('You showed up on 5 of the last 7 days.');
    expect(screen.queryByTestId('progress-protein')).toBeNull();
    await act(async () => setNumbersOff(false, 'settings'));
  });

  it('lets a quiet week be quiet: no empty chart, no zeros, and one easy way back', async () => {
    await open([20, 21, 22].map((b) => on(day(b), 60)));
    expect(line()).toBe('It was a quiet week, and that is okay.');
    expect(screen.queryByTestId('progress-also')).toBeNull();
    expect(screen.queryByTestId(`bar-${day(0)}`)).toBeNull();
    expect(screen.getByTestId('progress-streak').props.accessibilityLabel).toContain('Best streak: 3 days. One meal restarts it.');
    await fireEvent.press(screen.getByTestId('week-step-go'));
    expect(router.push).toHaveBeenCalledWith('/log');
  });

  it('keeps feelings and kind days off a page that does not check in', async () => {
    await cacheProfile({ ...profile, sex: 'male' });
    await put(FEEL, { on: null, topics: [], asked: true, days: felt([2, 2, 1, 2, 2], [], 'mood') });
    await put(KIND, { days: [0, 1, 2].map((b) => ({ date: day(b), kind: 'sun', breath: false, note: null })), turn: null, shortBreaths: false });
    await open(undefined, [workout({ id: 'w-1', date: day(0), minutes: 30 })]);
    expect(line()).toBe('You showed up every day this week.');
    expect(screen.queryByTestId('progress-kind')).toBeNull();
    expect(screen.queryByTestId('week-step-support')).toBeNull();
  });
});
