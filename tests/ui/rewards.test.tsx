import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { CARD_KEYS } from '@core/foodCards.ts';
import { newFirstWeek } from '@core/firstWeek.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MilestoneKey } from '@core/milestones.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCalm, setNumbersOff } from '@/calm/calm.ts';
import { clearDinner } from '@/dinner/dinner.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { clearFirstWeek } from '@/firstWeek/firstWeek.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { clearGifts, giftReadyStore, giftStore, moveGifts, openingStore } from '@/rewards/gifts.ts';
import { giftRoute, giftTitle } from '@/rewards/giftWords.ts';
import { RewardsScreen } from '@/screens/rewards/RewardsScreen.tsx';
import { clearSeasonState, noteSeasonTier, trophyStore } from '@/seasons/seasonState.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const words = (id: string) => allText(screen.getByTestId(id)).join('');
const BANNED = /\b(left|remaining|budgets?|goals?|calories|kcal|weight|guilt|cheat|missed)\b/i;
const TODAY = '2026-12-02';
const KEY = 'net-ai/gift/v1/user-1';
// Noon in Chicago (18:00Z), or 7am (13:00Z) for an early breakfast.
const on = (date: string, protein: number, hourZ = 18) =>
  meal({ foodName: 'Chicken bowl', caloriesPerServing: 500, proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: `${date}T${hourZ}:00:00.000Z` });

function seed(meals: ReturnType<typeof meal>[], milestones: MilestoneKey[] = []) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-02T17:00:00.000Z'), recentFrom: '2026-10-01T18:00:00.000Z', recentMeals: meals, milestones },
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

const kept = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
const keep = (record: object) => AsyncStorage.setItem(KEY, JSON.stringify({ today: null, waiting: [], opened: [], ...record }));

async function open(who: Profile = profile) {
  await cacheProfile(who);
  await render(<RewardsScreen />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Wednesday 2026-12-02, noon in Chicago: day 24 of season 12 (Nov 9 to Dec 6).
  jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await clearSeasonState(null, { erase: false });
  await clearGifts('user-1', { erase: true });
  await clearFirstWeek('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
  await clearDinner('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  resetWaterForTests();
  await setReduceMotion(true);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await setReduceMotion(false);
});

describe('Rewards', () => {
  it('has everything earned on one page: the gift, the level, the season, the cards and the badges', async () => {
    // Five days in a row with 100g of protein: 5 x 50 points, and more for each day in a row.
    seed(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].map((d) => on(d, 100)));
    await keep({ today: { date: TODAY, thing: 'two_meals' }, opened: [{ date: '2026-12-01', thing: 'plant', card: 'lentils' }] });
    await open();
    expect(words('gift-thing')).toBe('Log two meals');
    expect(allText(screen.getByTestId('rewards-level')).join(' ')).toContain('Level 3');
    expect(words('rewards-next-look')).toContain('Level 4');
    expect(words('season-days')).toBe('4 days to go');
    expect(words('season-next')).toBe('270 points to the Bronze trophy');
    for (const rank of ['bronze', 'silver', 'gold']) expect(screen.getByTestId(`season-trophy-${rank}-next`)).toBeTruthy();
    expect(words('rewards-cards-count')).toBe('1 of 27');
    expect(screen.getByTestId('food-card-lentils')).toBeTruthy();
    expect(screen.getAllByTestId('food-card-missing')).toHaveLength(5);
    expect(screen.getByTestId('badge-grid')).toBeTruthy();
    // No tiers, stickers or quests any more.
    expect(text()).not.toMatch(/\b(tier|sticker|quests?|challenge)\b/i);
    expect(text()).not.toMatch(BANNED);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(track).toHaveBeenCalledWith('season_viewed', { season: 12, tier: 2 });
    // How points work opens on a tap.
    expect(text()).not.toContain('Each Power Up: +15 (up to 2 a day)');
    await fireEvent.press(screen.getByTestId('xp-how'));
    expect(allText(screen.getByTestId('xp-how-list')).join(' ')).toContain('Each Power Up: +15 (up to 2 a day)');
    await fireEvent.press(screen.getByTestId('rewards-back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('shows the level, the milestones and the badges from what Home already has', async () => {
    seed([on('2026-11-30', 120), on('2026-12-01', 60), on('2026-12-02', 130)], ['first_meal', 'first_protein_hit']);
    await open();
    expect(screen.getByTestId('earned-first_protein_hit')).toBeTruthy();
    // 3 days: 20 + 10 each, plus 24 + 12 + 26 for protein = 152 XP, level 2.
    expect(text()).toContain('Level 2: Spark');
    expect(text()).toContain('52 of 150 XP to Level 3');
    // 3 days logged is short of Logger's first tier (7).
    expect(screen.getByTestId('badge-logger').props.accessibilityLabel).toBe('Logger, Not yet. Log on 7 days: 3 of 7');
    expect(screen.getByTestId('badge-peak').props.accessibilityLabel).toBe('Protein peak, Bronze. Have a 150g protein day: 130 of 150');
    expect(screen.getByTestId('badge-mover').props.accessibilityLabel).toContain('Mover');
  });

  it('starts with an invitation, never a scolding', async () => {
    seed([]);
    await open();
    expect(screen.getByTestId('gift-todo')).toBeTruthy();
    expect(words('season-next')).toMatch(/^Log a meal/);
    expect(words('rewards-cards-count')).toBe('0 of 27');
    expect(text()).toContain('Every gift has a food card inside');
    expect(screen.queryByTestId('rewards-shelf')).toBeNull();
    expect(text()).not.toMatch(BANNED);
  });

  it('keeps the trophies from other seasons', async () => {
    seed([...earlySeason(), on('2026-12-02', 40)]);
    await open();
    expect(screen.getByTestId('rewards-shelf')).toBeTruthy();
    expect(screen.getByLabelText('Season 11, Gold trophy')).toBeTruthy();
  });

  it('reads a card where it was tapped, and shows them all', async () => {
    seed([on(TODAY, 40)]);
    await keep({ opened: [{ date: '2026-12-01', thing: 'plant', card: 'salmon' }, { date: '2026-11-30', thing: 'water', card: 'egg' }] });
    await open();
    expect(screen.queryByTestId('food-card-open')).toBeNull();
    await fireEvent.press(screen.getByTestId('food-card-salmon'));
    expect(allText(screen.getByTestId('food-card-open')).join(' ')).toMatch(/^Salmon .{20,}/);
    await fireEvent.press(screen.getByTestId('food-card-egg'));
    expect(allText(screen.getByTestId('food-card-open')).join(' ')).toMatch(/^Eggs /);
    await fireEvent.press(screen.getByTestId('food-card-close'));
    expect(screen.queryByTestId('food-card-open')).toBeNull();
    await fireEvent.press(screen.getByTestId('rewards-cards-all'));
    expect(screen.getAllByTestId('food-card-missing')).toHaveLength(25);
  });

  it('opens every waiting gift, one after the other', async () => {
    seed([on(TODAY, 40)]);
    await keep({ waiting: [{ date: '2026-12-01', thing: 'plant' }, { date: TODAY, thing: 'water' }] });
    await open();
    expect(text()).toContain('And one more after it.');
    await fireEvent.press(screen.getByTestId('gift-open'));
    expect(words('gift-moment-count')).toBe('1 of 27 cards found');
    // The card is kept already, whatever happens next.
    expect((await kept()).opened).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('gift-keep'));
    expect(words('gift-moment-count')).toBe('2 of 27 cards found');
    await fireEvent.press(screen.getByTestId('gift-keep'));
    expect(screen.queryByTestId('gift-moment')).toBeNull();
    expect(screen.getByTestId('gift-opened')).toBeTruthy();
    expect(words('rewards-cards-count')).toBe('2 of 27');
  });

  it('fills a glass right from the card on a water day, and asks for something else with a tap', async () => {
    seed([on(TODAY, 40)]);
    await keep({ today: { date: TODAY, thing: 'water' }, opened: [{ date: '2026-12-01', thing: 'plant', card: 'egg' }] });
    await open();
    expect(words('gift-progress')).toBe('0 of 4');
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('gift-go'));
    expect(words('gift-progress')).toBe('3 of 4');
    await fireEvent.press(screen.getByTestId('gift-other'));
    const { thing } = (await kept()).today;
    expect(thing).not.toBe('water');
    expect(words('gift-thing')).toBe(giftTitle({ thing, need: 56 }));
  });

  it("waits for its day in someone's first week", async () => {
    await AsyncStorage.setItem('net-ai/first-week/v1/user-1', JSON.stringify(newFirstWeek(TODAY)));
    seed([on(TODAY, 40)]);
    await open();
    for (const id of ['gift-todo', 'rewards-cards', 'rewards-season']) expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.getByTestId('rewards-level')).toBeTruthy();
    expect(await kept()).toBeNull();
  });

  it('has nothing said in grams with numbers off', async () => {
    seed([on(TODAY, 40)]);
    await keep({ today: { date: TODAY, thing: 'protein_target' }, opened: [{ date: '2026-12-01', thing: 'plant', card: 'egg' }] });
    await setNumbersOff(true, 'settings');
    await open();
    expect(words('gift-thing')).toBe('Fill up on protein today');
    expect(screen.queryByTestId('gift-progress')).toBeNull();
  });

  it('only shows the cards someone could eat', async () => {
    seed([on(TODAY, 40)]);
    await open({ ...profile, diet: 'vegan' });
    const total = Number(words('rewards-cards-count').split(' ').pop());
    expect(total).toBeLessThan(27);
    expect(total % 3).toBe(0);
  });
});

describe('Gifts on the phone', () => {
  it('counts what was done, but never what a family has for dinner', async () => {
    seed([on(TODAY, 40)]);
    await keep({ today: { date: TODAY, thing: 'water' } });
    await open();
    for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('gift-go'));
    expect(giftReadyStore.get()).toEqual({ date: TODAY, thing: 'water' });
    expect(track).toHaveBeenCalledWith('quest_done', { quest: 'water' });
    await screen.unmount();
    (track as jest.Mock).mockClear();
    await clearGifts('user-1', { erase: true });
    await keep({ today: { date: TODAY, thing: 'dinner' } });
    await AsyncStorage.setItem('net-ai/dinner/v1/user-1', JSON.stringify({ on: true, off: [TODAY] }));
    await clearDinner(null, { erase: false });
    await open();
    expect((track as jest.Mock).mock.calls.filter(([name]) => name === 'quest_done')).toEqual([]);
  });

  it("comes along when a guest makes an account, and is erased with the account", async () => {
    await AsyncStorage.setItem('net-ai/gift/v1/guest-1', JSON.stringify({ today: { date: TODAY, thing: 'water' }, waiting: [{ date: '2026-12-01', thing: 'plant' }], opened: [{ date: '2026-11-30', thing: 'plant', card: 'egg' }] }));
    await keep({ opened: [{ date: '2026-11-20', thing: 'plant', card: 'tea' }] });
    await moveGifts('guest-1', 'user-1');
    expect(await kept()).toEqual({
      today: { date: TODAY, thing: 'water' },
      waiting: [{ date: '2026-12-01', thing: 'plant' }],
      opened: [{ date: '2026-11-30', thing: 'plant', card: 'egg' }, { date: '2026-11-20', thing: 'plant', card: 'tea' }],
    });
    expect(await AsyncStorage.getItem('net-ai/gift/v1/guest-1')).toBeNull();
    // Signing out keeps them for next time; deleting the account doesn't.
    await clearGifts('user-1', { erase: false });
    expect(giftStore.get().userId).toBeNull();
    expect(openingStore.get()).toBeNull();
    expect(await kept()).not.toBeNull();
    await clearGifts('user-1', { erase: true });
    expect(await kept()).toBeNull();
  });

  it('has somewhere to go for every thing it asks', () => {
    expect(giftRoute('water', true)).toBeNull();
    expect(giftRoute('protein_target', true)).toBe('/eat');
    expect(giftRoute('protein_target', false)).toBe('/ideas');
    expect(giftRoute('dinner', true)).toEqual({ pathname: '/eat', params: { when: 'tonight' } });
    expect(CARD_KEYS.length).toBeGreaterThanOrEqual(27);
  });
});

describe('Season trophies (Stage 28)', () => {
  it('celebrates each trophy once, quietly passes the steps between, and a new season starts from 0', async () => {
    await noteSeasonTier('user-1', 12, 2); // first look ever: quiet
    await noteSeasonTier('user-1', 12, 3);
    expect(trophyStore.get()).toBeNull();
    expect(track).toHaveBeenCalledWith('season_tier_reached', { season: 12, tier: 3 });
    await noteSeasonTier('user-1', 12, 4);
    expect(trophyStore.get()).toEqual({ season: 12, trophy: 'bronze' });
    trophyStore.set(null);
    await noteSeasonTier('user-1', 12, 6);
    expect(trophyStore.get()).toBeNull();
    await noteSeasonTier('user-1', 12, 8);
    expect(trophyStore.get()).toEqual({ season: 12, trophy: 'silver' });
    trophyStore.set(null);
    await noteSeasonTier('user-1', 13, 1);
    expect(trophyStore.get()).toBeNull();
    await noteSeasonTier('user-1', 13, 4);
    expect(trophyStore.get()).toEqual({ season: 13, trophy: 'bronze' });
    await clearSeasonState('user-1', { erase: true });
    expect(await AsyncStorage.getItem('net-ai/season-seen/v1/user-1')).toBeNull();
  });
});
