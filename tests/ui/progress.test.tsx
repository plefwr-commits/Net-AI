import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { ProgressScreen } from '@/screens/progress/ProgressScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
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
    expect(screen.getByTestId('progress-streak').props.accessibilityLabel).toBe('Streak: 3 days. Best: 3 days');
    expect(screen.getByTestId('bar-2026-12-02').props.accessibilityLabel).toBe('Wednesday: 130g protein, target hit');
    expect(screen.getByTestId('bar-2026-12-01').props.accessibilityLabel).toBe('Tuesday: 60g protein');
    expect(screen.getByTestId('best-day').props.children).toBe('Best protein day: Wednesday, 130g');
    expect(text()).toContain('Target 112g');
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

  it('starts empty and kind, with nothing logged yet', async () => {
    await render(<ProgressScreen />);
    expect(screen.getByTestId('best-day').props.children).toBe('Log a meal and your protein shows up here.');
    expect(screen.getByTestId('progress-days').props.accessibilityLabel).toBe('Days logged: 0 of 7');
    expect(screen.queryByTestId('earned-first_meal')).toBeNull();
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
});
