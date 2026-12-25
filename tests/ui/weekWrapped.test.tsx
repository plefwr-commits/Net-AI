import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { wrapWeek } from '@core/weekWrapped.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { checkinStore, clearCheckins } from '@/checkin/dayCheckin.ts';
import { feedOrder } from '@/home/feedOrder.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { WeekWrappedScreen, WrappedHomeCard } from '@/screens/wrapped/WeekWrappedScreen.tsx';
import { clearWrappedSeen, loadWrappedSeen, wrappedCardDue, wrappedSeenStore } from '@/wrapped/weekWrapped.ts';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight)\b/i;
// Noon in Chicago (18:00Z), or 7am (13:00Z) for a breakfast.
const on = (date: string, protein: number, name = 'Chicken bowl', hourZ = 18) =>
  meal({ foodName: name, caloriesPerServing: 500, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T${hourZ}:00:00.000Z` });

function seed(meals: ReturnType<typeof meal>[], workouts: ReturnType<typeof workout>[] = []) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts },
    status: 'ready',
    loads: 1,
  });
}

/** Last week (Mon Nov 23 to Sun Nov 29): five days logged, protein on four, a chicken bowl three times. */
function bigWeek() {
  seed(
    [
      on('2026-11-23', 60),
      on('2026-11-23', 60, 'Steak and eggs', 13),
      on('2026-11-24', 70),
      on('2026-11-24', 50, 'Greek yogurt', 13),
      on('2026-11-25', 115, 'Chicken bowl'),
      on('2026-11-26', 120, 'Salmon plate'),
      on('2026-11-28', 40, 'Oats', 13),
      on('2026-12-01', 200, 'This week'), // not last week
    ],
    [workout({ date: '2026-11-24', minutes: 40, loggedAt: '2026-11-24T23:00:00.000Z' }), workout({ date: '2026-11-26', minutes: 25, loggedAt: '2026-11-26T23:00:00.000Z' })],
  );
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const next = () => fireEvent.press(screen.getByTestId('wrapped-tap'), { nativeEvent: { locationX: 300 } });

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile); // protein target 112g
  await clearCheckins(null, { erase: false });
  await clearWrappedSeen(null, { erase: false });
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Week Wrapped (Stage 27)', () => {
  it("tells last week's story, slide by slide, and ends on a card to share", async () => {
    bigWeek();
    await act(async () => {
      checkinStore.set({
        userId: 'user-1',
        days: Object.fromEntries(
          ['2026-11-23', '2026-11-24', '2026-11-25'].map((d) => [d, { date: d, quality: 4, hours: 8, dayType: 'full', wakeMinutes: 420, stepsDone: false }]),
        ),
      });
    });
    await render(<WeekWrappedScreen />);
    await flush();
    expect(text()).toContain('Your week, wrapped');
    expect(screen.getByTestId('wrapped-range').props.children).toBe('Nov 23 to 29');
    expect(track).toHaveBeenCalledWith('wrapped_viewed', { persona: 'protein_machine', days: 5 });
    expect(wrappedSeenStore.get().weeks).toEqual(['2026-11-23']);
    expect(screen.getByTestId('wrapped-bars').props.accessibilityLabel).toBe('1 of 8');

    await next();
    expect(text()).toContain('You showed up');
    expect(screen.getByTestId('wrapped-days')).toBeTruthy();
    expect(text()).toContain('of 7 days');
    // The big number says it; the line under it doesn't say it again.
    expect(text()).not.toContain('5 of 7 days');
    expect(text()).toContain('Most of the week. That is how habits are built.');
    expect(screen.getByTestId('wrapped-orb-0').props.style).toEqual(expect.arrayContaining([expect.objectContaining({ borderWidth: expect.any(Number) })]));

    await next();
    expect(text()).toContain('Protein this week');
    expect(text()).toContain('515g');
    expect(text()).toContain("That's about 17 chicken breasts' worth");
    expect(text()).toContain('You hit your protein on 4 days');

    await next();
    expect(text()).toContain('Your best day');
    expect(screen.getByTestId('wrapped-best-day').props.children).toBe('Tuesday');

    await next();
    expect(text()).toContain('Your signature dish');
    expect(screen.getByTestId('wrapped-dish').props.children).toBe('Chicken bowl');
    expect(text()).toContain('Logged 3 times this week');

    await next();
    expect(text()).toContain('You kept it moving');
    expect(text()).toContain('65 min');
    expect(text()).toContain('of Power Up on 2 days');
    expect(text()).toContain('of sleep a night');

    await next();
    expect(text()).toContain("Your week's title is...");
    expect(screen.getByTestId('wrapped-persona').props.children).toBe('The Protein Machine');

    // Back, then forward again: the left third goes back.
    await fireEvent(screen.getByTestId('wrapped-tap'), 'layout', { nativeEvent: { layout: { width: 300, height: 600 } } });
    await fireEvent.press(screen.getByTestId('wrapped-tap'), { nativeEvent: { locationX: 20 } });
    expect(text()).toContain('You kept it moving');
    await next();
    await next();

    expect(screen.getByTestId('wrapped-card-persona').props.children).toBe('The Protein Machine');
    expect(text()).toContain('Week of Nov 23 to 29');
    expect(text()).toContain('5/7');
    expect(text()).toContain('Signature dish: Chicken bowl');
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);

    await fireEvent.press(screen.getByTestId('wrapped-share'));
    await flush();
    expect(Sharing.shareAsync).toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('wrapped_shared', { persona: 'protein_machine' });

    await fireEvent.press(screen.getByTestId('wrapped-again'));
    expect(text()).toContain('Tap to start');
    await fireEvent.press(screen.getByTestId('wrapped-close'));
    expect(router.back).toHaveBeenCalled();
  });

  it("doesn't say they moved in a week with no movement logged", async () => {
    // Meals with plants, and no walk or workout.
    seed([on('2026-11-23', 30, 'Lentil soup'), on('2026-11-24', 30, 'Greek yogurt with berries')]);
    await render(<WeekWrappedScreen />);
    await flush();
    for (let i = 0; i < 8 && screen.queryByTestId('wrapped-moves-title') === null; i++) await next();
    expect(screen.getByTestId('wrapped-moves-title').props.children).toBe('Also this week');
    expect(screen.getByTestId('wrapped-move-plants')).toBeTruthy();
    expect(text()).not.toMatch(/moving|time to move/i);
  });

  it('a quiet week is a fresh start, never a failure', async () => {
    seed([]);
    await render(<WeekWrappedScreen />);
    await flush();
    expect(screen.getByTestId('wrapped-bars').props.accessibilityLabel).toBe('1 of 3');
    await next();
    expect(screen.getByTestId('wrapped-persona').props.children).toBe('The Fresh Start');
    expect(text()).toContain('Every week is a new story. This one starts now.');
    await next();
    expect(text()).toContain('0/7');
    expect(screen.getByTestId('wrapped-card-meals')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);
  });

  it('can wrap a chosen week, so far', async () => {
    bigWeek();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ week: '2026-11-30' });
    await render(<WeekWrappedScreen />);
    await flush();
    expect(screen.getByTestId('wrapped-range').props.children).toBe('Nov 30 to Dec 6');
    await next();
    expect(text()).toContain('of 3 days');
  });

  it('remembers which weeks were watched', async () => {
    bigWeek();
    await render(<WeekWrappedScreen />);
    await flush();
    await clearWrappedSeen(null, { erase: false });
    await loadWrappedSeen();
    expect(wrappedSeenStore.get().weeks).toEqual(['2026-11-23']);
  });

  it("Home's card: Sunday evening to Tuesday, first in the feed, and opens the story", async () => {
    expect(wrappedCardDue(17 * 60, 7)).toBe(true);
    expect(wrappedCardDue(16 * 60, 7)).toBe(false);
    expect(wrappedCardDue(8 * 60, 1)).toBe(true);
    expect(wrappedCardDue(23 * 60, 2)).toBe(true);
    expect(wrappedCardDue(9 * 60, 3)).toBe(false);
    expect(feedOrder({ appMinutes: 13 * 60, present: new Set(['checkin', 'wrapped', 'gift']), newInsight: false }).now).toEqual(['wrapped', 'checkin', 'gift']);
    expect(feedOrder({ appMinutes: 8 * 60, present: new Set(['checkin', 'wrapped', 'gift']), newInsight: false }).now).toEqual(['checkin', 'wrapped', 'gift']);

    const w = wrapWeek({ weekStart: '2026-11-23', through: '2026-11-29', scores: [], meals: [], timeZone: 'America/Chicago', sleep: [], sleepMin: 7 });
    await render(<WrappedHomeCard wrapped={{ ...w, persona: 'mover' }} />);
    expect(text()).toContain('Your title this week: The Mover. Tap to see your story.');
    await fireEvent.press(screen.getByTestId('wrapped-home'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/wrapped', params: { week: '2026-11-23' } });
  });
});
