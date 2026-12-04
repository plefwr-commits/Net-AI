import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { seasonOf } from '@core/seasons.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { feedOrder } from '@/home/feedOrder.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { SeasonHomeCard, SeasonScreen } from '@/screens/seasons/SeasonScreen.tsx';
import { clearSeasonState, noteSeasonTier, seasonTierStore } from '@/seasons/seasonState.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight)\b/i;
// Noon in Chicago (18:00Z), or 7am (13:00Z) for an early breakfast.
const on = (date: string, protein: number, hourZ = 18) =>
  meal({ foodName: 'Chicken bowl', caloriesPerServing: 500, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T${hourZ}:00:00.000Z` });

function seed(meals: ReturnType<typeof meal>[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

/** Every day of season 11 (Early Bird, Oct 12 to Nov 8) with a 7am breakfast. */
function earlySeason() {
  const meals = [];
  for (let d = new Date('2026-10-12T13:00:00Z'); d <= new Date('2026-11-08T13:00:00Z'); d = new Date(d.getTime() + 86_400_000)) {
    meals.push(on(d.toISOString().slice(0, 10), 100, 13));
  }
  return meals;
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, noon in Chicago: day 24 of season 12 (Streak Summit, Nov 9 to Dec 6).
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile);
  await clearSeasonState(null, { erase: false });
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Seasons (Stage 28)', () => {
  it("shows this season's theme, tier, bar, bonus and track", async () => {
    // Five days in a row with 100g of protein: 5 x 50 points, +20 for each of 4 days in a row.
    seed(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].map((d) => on(d, 100)));
    await render(<SeasonScreen />);
    expect(text()).toContain('Streak Summit');
    expect(text()).toContain('Season 12');
    expect(screen.getByTestId('season-days').props.children).toBe('4 days to go');
    expect(screen.getByTestId('season-tier').props.children).toBe('2');
    expect(screen.getByTestId('season-rank').props.children).toBe('Rookie');
    expect(screen.getByTestId('season-next').props.children).toBe('120 pts to tier 3');
    expect(text()).toContain('Every day in a row earns +20');
    expect(text()).toContain('Earned 4 times: +80 pts');
    // Two stickers lit, the third pulsing next, the rest locked; trophies at 4, 8 and 12.
    expect(screen.getByTestId('season-sticker-1-on')).toBeTruthy();
    expect(screen.getByTestId('season-sticker-2-on')).toBeTruthy();
    expect(screen.getByTestId('season-sticker-3-next')).toBeTruthy();
    expect(screen.getByTestId('season-sticker-4-off').props.accessibilityLabel).toBe('Tier 4, Bronze trophy, at 600 pts');
    expect(text()).toContain('Next: Star at tier 3');
    expect(text()).toContain('Reach tier 4 this season to win your first trophy.');
    expect(track).toHaveBeenCalledWith('season_viewed', { season: 12, tier: 2 });
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('season-back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('starts at tier 0 with an invitation, never a scolding', async () => {
    seed([]);
    await render(<SeasonScreen />);
    expect(screen.getByTestId('season-tier').props.children).toBe('0');
    expect(screen.getByTestId('season-next').props.children).toBe('Log a meal to start climbing');
    expect(screen.getByTestId('season-sticker-1-next')).toBeTruthy();
    expect(text()).toContain('Not earned yet this season');
    expect(text()).not.toMatch(BANNED);
  });

  it('puts past trophies on the shelf', async () => {
    // 28 days x (50 + 25 for breakfast before 9am) = 2,100 points: tier 12, gold.
    seed([...earlySeason(), on('2026-12-02', 40)]);
    await render(<SeasonScreen />);
    expect(screen.getByTestId('season-shelf')).toBeTruthy();
    expect(screen.getByLabelText('Season 11, Early Bird Season: tier 12')).toBeTruthy();
    expect(text()).toContain('Gold trophy');
  });

  it('celebrates each new tier once, and a new season starts from 0', async () => {
    await noteSeasonTier('user-1', 12, 3); // first look ever: quiet
    expect(seasonTierStore.get()).toBeNull();
    await noteSeasonTier('user-1', 12, 3);
    expect(seasonTierStore.get()).toBeNull();
    await noteSeasonTier('user-1', 12, 4);
    expect(seasonTierStore.get()).toEqual({ season: 12, tier: 4 });
    expect(track).toHaveBeenCalledWith('season_tier_reached', { season: 12, tier: 4 });
    seasonTierStore.set(null);
    await noteSeasonTier('user-1', 13, 0); // a new season: quiet until a tier
    expect(seasonTierStore.get()).toBeNull();
    await noteSeasonTier('user-1', 13, 1);
    expect(seasonTierStore.get()).toEqual({ season: 13, tier: 1 });
    await clearSeasonState('user-1', { erase: true });
    expect(await AsyncStorage.getItem('net-ai/season-seen/v1/user-1')).toBeNull();
  });

  it("Home's card shows the tier and opens the season; a new season jumps up the feed", async () => {
    const now = { season: seasonOf('2026-12-02'), points: { total: 330, base: 250, bonus: 80, bonusCount: 4 }, tier: { tier: 2, intoTier: 30, forNext: 150, progress: 0.2 } };
    await render(<SeasonHomeCard now={now} toGo={4} />);
    expect(text()).toContain('Streak Summit');
    expect(text()).toContain('120 pts to tier 3');
    await fireEvent.press(screen.getByTestId('season-home'));
    expect(router.push).toHaveBeenCalledWith('/season');

    const present = new Set(['season', 'checkin', 'tonight', 'quests', 'day'] as const);
    expect(feedOrder({ appMinutes: 13 * 60, present, newInsight: false }).now).not.toContain('season');
    expect(feedOrder({ appMinutes: 13 * 60, present, newInsight: false, newSeason: true }).now[1]).toBe('season');
  });
});
