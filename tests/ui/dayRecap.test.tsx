import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { scoreDay } from '@core/dayScore.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { DayScoreCard } from '@/screens/home/DayScoreCard.tsx';
import { DayRecapScreen } from '@/screens/recap/DayRecapScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;
const on = (date: string, protein: number, name = 'Chicken bowl') =>
  meal({ foodName: name, caloriesPerServing: 500, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T18:00:00.000Z` });

function seed(meals: ReturnType<typeof meal>[], workouts: ReturnType<typeof workout>[] = []) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-28T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts },
    status: 'ready',
    loads: 1,
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, 12pm in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile); // protein target 112g, female
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('The daily recap (Stage 19)', () => {
  it("scores today so far, with the tier, every part, the highlights and what's still in reach", async () => {
    seed([on('2026-12-02', 40, 'Greek yogurt bowl'), on('2026-12-02', 45, 'Steak and eggs'), on('2026-12-02', 35)]);
    await render(<DayRecapScreen />);
    expect(screen.getByTestId('recap-date').props.children).toBe('Today');
    expect(text()).toContain('Your day so far');
    expect(screen.getByTestId('recap-score').props.accessibilityLabel).toMatch(/^Day score (7[5-9]|8\d) out of 100\. On fire$/);
    expect(screen.getByTestId('recap-tier').props.children).toBe('On fire');
    expect(screen.getByTestId('recap-part-protein-points').props.children).toBe('40 of 40');
    expect(screen.getByTestId('recap-part-logging-points').props.children).toBe('20 of 20');
    expect(screen.getByTestId('recap-part-fuel-points').props.children).toBe('15 of 15');
    expect(screen.getByTestId('recap-part-move-points').props.children).toBe('0 of 15');
    expect(text()).toContain('120g of 112g protein');
    expect(text()).toContain('3 meals logged');
    expect(text()).toContain('Top protein: Steak and eggs, 45g');
    expect(text()).toContain('Still time today');
    expect(text()).toContain('A 30 minute Power Up adds up to +15 points.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    expect(text()).not.toMatch(/kcal|calories/i);
  });

  it('calls out a new best day, and steps back to earlier days', async () => {
    seed([on('2026-12-01', 30), on('2026-12-02', 60), on('2026-12-02', 60)], [workout({ date: '2026-12-02', minutes: 30 })]);
    await render(<DayRecapScreen />);
    expect(screen.getByTestId('recap-new-best')).toBeTruthy();
    expect(screen.queryByTestId('recap-next')).toBeNull(); // nothing after today
    await fireEvent.press(screen.getByTestId('recap-prev'));
    expect(screen.getByTestId('recap-date').props.children).toBe('Tuesday, December 1');
    expect(text()).toContain('Your day recap');
    expect(text()).toContain("Tomorrow's boost");
    expect(screen.queryByTestId('recap-new-best')).toBeNull();
    expect(screen.getByTestId('recap-next')).toBeTruthy();
  });

  it('is a fresh start on a day with nothing logged', async () => {
    seed([]);
    await render(<DayRecapScreen />);
    expect(screen.getByTestId('recap-tier').props.children).toBe('Fresh start');
    expect(screen.queryByTestId('recap-highlights')).toBeNull();
    expect(text()).toContain('Hit your protein for up to +40 points.');
  });

  it("opens a day's recap from Home's card", async () => {
    const day = scoreDay({ date: '2026-12-01', meals: [on('2026-12-01', 60)], workouts: [], proteinTargetG: 112, floorKcal: 1200, quests: [] });
    await render(<DayScoreCard day={day} yesterday />);
    expect(text()).toContain("Yesterday's recap");
    expect(screen.getByTestId('day-score-tier').props.children).toBe('Warm-up day');
    await fireEvent.press(screen.getByTestId('day-score-card'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/recap', params: { date: '2026-12-01' } });
  });
});
