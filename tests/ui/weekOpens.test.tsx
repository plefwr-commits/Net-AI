// Progress opens the week like a story the first time it's seen: its days one
// after another, then the next step, then the numbers. A heavy week opens quietly,
// and nothing is told twice. What's further down waits to be scrolled to.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { SeenPage } from '@/components/seen.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearKind } from '@/kind/kind.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { weekTold } from '@/progress/weekTold.ts';
import { ProgressScreen } from '@/screens/progress/ProgressScreen.tsx';
import { duration, size } from '@/theme/tokens.ts';
import { clearWeekTests } from '@/why/weekTests.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/lib/haptics.ts', () => ({ ...jest.requireActual('@/lib/haptics.ts'), playHaptic: jest.fn() }));

const day = (back: number) => new Date(Date.parse('2026-12-02T12:00:00Z') - back * 86_400_000).toISOString().slice(0, 10);
const on = (date: string, protein: number) => meal({ caloriesPerServing: 600, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T18:00:00.000Z` });
const felt = (dim: string, now: number[], before: number[]) =>
  [...now, ...before].map((v, i) => ({ date: day(i), sleep: 3, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${day(i)}T14:00:00.000Z`, [dim]: v }));
const text = () => allText(screen.toJSON()).join(' | ');
const ticks = () => (playHaptic as jest.Mock).mock.calls.filter(([name]) => name === 'tick').length;

async function after(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function open(days: ReturnType<typeof felt>) {
  await AsyncStorage.setItem('net-ai/feel-good/v1/user-1', JSON.stringify({ on: null, topics: [], asked: true, days }));
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
      recentFrom: '2026-10-28T18:00:00.000Z',
      recentMeals: Array.from({ length: 13 }, (_, i) => on(day(i), i < 4 ? 130 : 60)),
    },
    status: 'ready',
    loads: 1,
  });
  await render(<ProgressScreen />);
  // The phone reads what it keeps before there's a sentence.
  for (let i = 0; i < 5; i += 1) await after(0);
}

const BETTER = felt('energy', [4, 4, 3, 4, 5, 4, 4], [2, 2, 3, 2, 3, 2, 2]);
const HEAVY = felt('mood', [2, 2, 1, 2, 2], [3, 3, 3]);

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z') });
  await setReduceMotion(false);
  await AsyncStorage.clear();
  weekTold(null);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile);
});

afterEach(async () => {
  await act(async () => {
    await Promise.all([clearFeelGood('user-1', { erase: true }), clearKind('user-1', { erase: true }), clearWeekTests('user-1', { erase: true })]);
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  });
  await setReduceMotion(true);
  jest.useRealTimers();
});

describe('The week opening', () => {
  it('has its sentence whole from the start, a small buzz for each day, and petals', async () => {
    await open(BETTER);
    expect(screen.getByTestId('week-story-line').props.children).toBe('You had more energy than the week before.');
    expect(ticks()).toBe(0);
    await after(duration.weekWait + duration.weekDay * 2 + 20);
    expect(ticks()).toBe(3);
    await after(duration.weekTold);
    expect(ticks()).toBe(7);
    expect(screen.getByTestId('petal-burst')).toBeTruthy();
  });

  it('counts the numbers up from one, never from a zero, and says the real one to a screen reader all along', async () => {
    await open(BETTER);
    expect(screen.getByTestId('progress-days').props.accessibilityLabel).toBe('Days logged: 7 of 7');
    expect(text()).toContain('1 of 7');
    expect(text()).not.toMatch(/\b0 of 7|\b0 days/);
    await after(duration.weekNumbers + duration.countUp + 100);
    expect(text()).toContain('7 of 7');
    expect(text()).toContain('Streak: 13 days');
  });

  it('opens a heavy week with no buzz and no petals', async () => {
    await open(HEAVY);
    expect(screen.getByTestId('week-story-line').props.children).toMatch(/^It was a heavy week/);
    await after(duration.weekTold);
    expect(ticks()).toBe(0);
    expect(screen.queryByTestId('petal-burst')).toBeNull();
  });

  it('is told once: back from "Moves" it is simply there', async () => {
    await open(BETTER);
    await after(300);
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    await after(duration.normal);
    jest.clearAllMocks();
    await fireEvent.press(screen.getByTestId('progress-view-week'));
    expect(text()).toContain('7 of 7');
    await after(duration.weekTold);
    expect(ticks()).toBe(0);
    expect(screen.queryByTestId('petal-burst')).toBeNull();
  });
});

describe('Being scrolled to', () => {
  it('is seen once enough of it shows, and only once', () => {
    const page = new SeenPage();
    page.look({ height: 700 });
    const near = jest.fn();
    const far = jest.fn();
    page.watchFor(300, near);
    page.watchFor(900, far);
    expect(near).toHaveBeenCalledTimes(1);
    expect(far).not.toHaveBeenCalled();
    page.look({ top: 900 + size.seenAfter - 700 });
    expect(far).not.toHaveBeenCalled();
    page.look({ top: 900 + size.seenAfter - 699 });
    page.look({ top: 2000 });
    expect(far).toHaveBeenCalledTimes(1);
    expect(near).toHaveBeenCalledTimes(1);
  });

  it('forgets what has left the page', () => {
    const page = new SeenPage();
    page.look({ height: 700 });
    const gone = jest.fn();
    page.watchFor(900, gone)();
    page.look({ top: 2000 });
    expect(gone).not.toHaveBeenCalled();
  });
});
