import { fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const BANNED = /\b(left|remaining|budgets?|goals?|obese|overweight|underweight)\b/i;
const text = () => allText(screen.toJSON()).join(' | ');
// Meals at a Chicago hour on a date (UTC-6 in December).
const at = (date: string, hour: number, protein: number) =>
  meal({ proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: new Date(Date.parse(`${date}T00:00:00Z`) + (hour + 6) * 3600_000).toISOString() });

beforeEach(() => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'),
      recentFrom: '2026-10-28T18:00:00.000Z',
      recentMeals: ['2026-11-29', '2026-11-30', '2026-12-01'].flatMap((d) => [at(d, 8, 30), at(d, 19, 40)]),
      recentWorkouts: [workout({ id: 'w1', date: '2026-11-30', minutes: 40 }), workout({ id: 'w2', date: '2026-12-01', minutes: 30, intensity: 'hard' })],
    },
    status: 'ready',
    loads: 1,
  });
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

async function open(who: Profile) {
  await cacheProfile(who);
  await render(<HealthScreen />);
}

describe('Health hub', () => {
  it("is theirs: their name, their numbers, and what matters most to them first", async () => {
    await open({ ...profile, displayName: 'Sam', focus: 'strength' });
    expect(track).toHaveBeenCalledWith('health_viewed');
    expect(screen.getByTestId('health-title').props.children).toBe("Sam's health");
    // Strength puts protein first.
    const cards = screen.getAllByTestId(/^health-(energy|protein|active|perMeal|rhythm|weight|water)$/).map((c) => c.props.testID);
    expect(cards[0]).toBe('health-protein');
    expect(cards).toHaveLength(7);
    // 70 g a day on 3 days at 70 kg = 1.0 g/kg against 1.6 for Lose.
    expect(screen.getByTestId('health-protein-value').props.children).toBe('1 g/kg');
    expect(screen.getByTestId('health-protein-status').props.children).toBe('On the way');
    expect(screen.getByTestId('health-active-value').props.children).toBe('100 of 150 min'); // 40 + 30 hard x2
    expect(screen.getByTestId('health-perMeal-value').props.children).toBe('6 of 6');
    expect(screen.getByTestId('health-rhythm-line').props.children).toBe('You usually eat from 8am to 7pm.');
    expect(screen.getByTestId('health-energy-value').props.children).toBe('1,420 cal at rest');
    expect(screen.getByTestId('health-water-value').props.children).toBe('About 10 cups');
    expect(screen.getByTestId('health-weight-value').props.children).toBe('111 to 149 lb');
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
  });

  it('opens how each one is worked out', async () => {
    await open(profile);
    expect(screen.queryByTestId('health-active-how')).toBeNull();
    await fireEvent.press(screen.getByTestId('health-active'));
    expect(screen.getByTestId('health-active-how')).toBeTruthy();
    expect(text()).toContain('Hard sessions count double');
    expect(track).toHaveBeenCalledWith('health_detail_opened', { metric: 'active' });
  });

  it('leaves out the weight range and says to check with a doctor while pregnant or breastfeeding', async () => {
    await open({ ...profile, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(screen.queryByTestId('health-weight')).toBeNull();
    expect(screen.getByTestId('health-pregnant').props.children).toBe('Pregnancy and breastfeeding change these numbers. Check them with your doctor.');
    expect(screen.getByTestId('health-title').props.children).toBe('Your health');
  });
});
