import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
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
});

describe('Your progress', () => {
  it('shows the week from what Home already has: days logged, protein days, the streak and the best day', async () => {
    homeDataStore.set({
      server: {
        ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
        recentFrom: '2026-10-28T18:00:00.000Z',
        recentMeals: [on('2026-11-30', 120), on('2026-12-01', 60), on('2026-12-02', 130)],
        milestones: ['first_meal', 'first_protein_hit'],
      },
      status: 'ready',
      loads: 1,
    });
    await render(<ProgressScreen />);
    expect(track).toHaveBeenCalledWith('progress_viewed');
    expect(screen.getByTestId('progress-days').props.accessibilityLabel).toBe('Days logged: 3 of 7');
    expect(screen.getByTestId('progress-protein').props.accessibilityLabel).toBe('Protein days: 2');
    expect(screen.getByTestId('progress-streak').props.accessibilityLabel).toBe('Streak: 3 days. Best: 3 days. 1 of 3 streak freezes');
    expect(screen.getByTestId('bar-2026-12-02').props.accessibilityLabel).toBe('Wednesday: 130g protein, target hit');
    expect(screen.getByTestId('bar-2026-12-01').props.accessibilityLabel).toBe('Tuesday: 60g protein');
    expect(screen.getByTestId('best-day').props.children).toBe('Best protein day: Wednesday, 130g');
    expect(text()).toContain('Target 112g');
    // One view at a time: levels and badges wait under Wins.
    expect(screen.queryByTestId('badge-grid')).toBeNull();
    await fireEvent.press(screen.getByTestId('progress-view-wins'));
    expect(screen.getByTestId('earned-first_protein_hit')).toBeTruthy();
    // 3 days: 20 + 10 each, plus 24 + 12 + 26 for protein = 152 XP, level 2.
    expect(text()).toContain('Level 2: Spark');
    expect(text()).toContain('52 of 150 XP to Level 3');
    expect(text()).toContain('How you earn XP');
    // Badges: 3 days logged is short of Logger's first tier (7).
    expect(screen.getByTestId('badge-logger').props.accessibilityLabel).toBe('Logger, Not yet. Log on 7 days: 3 of 7');
    expect(screen.getByTestId('badge-peak').props.accessibilityLabel).toBe('Protein peak, Bronze. Have a 150g protein day: 130 of 150');
  });

  it('never shows calories, and its one amber button shares', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentMeals: [on('2026-12-02', 40)] }, status: 'ready', loads: 1 });
    await render(<ProgressScreen />);
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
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

  it('opens on Wins from your level, and a tap picks another view', async () => {
    homeDataStore.set({ server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentMeals: [on('2026-12-02', 40)] }, status: 'ready', loads: 1 });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ view: 'wins', at: '1' });
    await render(<ProgressScreen />);
    expect(screen.getByTestId('badge-grid')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('progress-view-week'));
    expect(screen.getByTestId('progress-grid')).toBeTruthy();
    expect(screen.queryByTestId('badge-grid')).toBeNull();
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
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
    expect(text()).toContain('2 Power Ups'); // best week
    // How levels work opens on a tap.
    expect(text()).not.toContain('Each Power Up: +15 (up to 2 a day)');
    await fireEvent.press(screen.getByTestId('progress-view-wins'));
    await fireEvent.press(screen.getByTestId('xp-how'));
    expect(text()).toContain('Each Power Up: +15 (up to 2 a day)');
    expect(screen.getByTestId('badge-mover').props.accessibilityLabel).toContain('Mover');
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
