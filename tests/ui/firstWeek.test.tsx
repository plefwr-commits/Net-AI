// Stage 54: the first week on Home. Everything that helps is there from day 1;
// "Your first week" points at one thing a day; the two games arrive later as
// gifts that pop open (or early, for someone who can't wait); day 7 is a
// trophy. No record (anyone who set up before) means everything is open.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { addDays } from '@core/days.ts';
import { type FirstWeekRecord, newFirstWeek } from '@core/firstWeek.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCalm } from '@/calm/calm.ts';
import { clearCheckins } from '@/checkin/dayCheckin.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearFeelGood } from '@/feelGood/feelGood.ts';
import { clearFirstWeek, firstWeekStore, moveFirstWeek, noteTried } from '@/firstWeek/firstWeek.ts';
import { resetGardenState } from '@/garden/garden.ts';
import { clearGlp1 } from '@/glp1/glp1.ts';
import { resetShieldUpForTests } from '@/glp1/shieldUp.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore, shownNudgeStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore, resetLevelState } from '@/levels/levelState.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, type Profile } from '@/profile/profile.ts';
import { clearGifts } from '@/rewards/gifts.ts';
import { resetCelebrationsForTests } from '@/recovery/celebrate.ts';
import { clearRecovery } from '@/recovery/recovery.ts';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { RevealStep } from '@/screens/setup/RevealStep.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[^\x20-\x7E]/g, '');
const text = () => allText(screen.toJSON()).join(' | ');
/** A man's Today: his meal cards sit in the feed, and his tour has Cook this and Food and feel. */
const man: Profile = { ...profile, sex: 'male' };
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|skip(ped)?|guilt|cheat)\b/i;
const seen = { milestones: ['first_meal', 'first_protein_hit'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
// Monday 2026-11-30, noon in Chicago.
const TODAY = '2026-11-30';
const KEY = 'net-ai/first-week/v1/user-1';
/** The games' cards: the only ones that wait for their day. */
const GAMES = ['gift', 'muscle', 'crew', 'wrapped'];

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function quietToasts() {
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    momentStore.set(null);
  });
}

/** A first week that started `daysAgo` app days ago (0: today is day 1). */
async function startedDaysAgo(daysAgo: number, over: Partial<FirstWeekRecord> = {}) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...newFirstWeek(addDays(TODAY, -daysAgo)), ...over }));
}

async function stored(): Promise<FirstWeekRecord> {
  return JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
}

const eat = (date: string, protein = 30) =>
  meal({ foodName: `Lunch ${date}`, loggedAt: `${date}T18:00:00.000Z`, proteinGPerServing: protein, proteinGAtLog: protein });

async function renderHome(meals: MealRecord[] = [eat(TODAY)], who: Profile = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

/** The unlock waits for the open's request and its moment; give it that long. */
async function waitForUnlock() {
  return screen.findByTestId('unlock-moment', {}, { timeout: 3000 });
}

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 600));
  });
}

const NOT_CARDS = ['feed', 'title', 'toggle', 'cards'];
const feedKeys = () =>
  screen
    .queryAllByTestId(/^(now|more)-/)
    .map((n) => String(n.props.testID).replace(/^(now|more)-/, ''))
    .filter((k) => !NOT_CARDS.includes(k));

beforeEach(async () => {
  jest.clearAllMocks();
  // 12pm in Chicago, Monday 2026-11-30. Only the clock is faked.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
      'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval',
      'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  shownNudgeStore.set(null);
  momentStore.set(null);
  appOpenStore.set({ openId: 1, momentShown: false });
  momentTriggerStore.set(null);
  lastLogStore.set(null);
  earlierLogStore.set(null);
  chefSessionStore.set(null);
  resetLevelState();
  resetBadgeState();
  resetSeasonState();
  resetGardenState();
  resetWaterForTests();
  resetShieldUpForTests();
  resetCelebrationsForTests();
  await clearFirstWeek('user-1', { erase: true });
  await clearGifts('user-1', { erase: true });
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  await clearRecovery('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
});

afterEach(() => {
  setReduceMotion(false);
  jest.useRealTimers();
});

describe('The first week on Home (Stage 54)', () => {
  it('leaves everything open for anyone without a first week', async () => {
    await renderHome([eat(TODAY)], man);
    expect(screen.queryByTestId('first-week-card')).toBeNull();
    expect(screen.getByTestId('coach-open')).toBeTruthy();
    expect(feedKeys()).toEqual(expect.arrayContaining(['gift', 'power', 'cook', 'stats']));
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it('has everything that helps on day 1, with the tour above the meals and only the games to come', async () => {
    await startedDaysAgo(0);
    await renderHome([eat(TODAY)], man);
    expect(screen.getByTestId('coach-open')).toBeTruthy();
    expect(feedKeys()).toEqual(expect.arrayContaining(['power', 'cook', 'garden', 'feel', 'stats']));
    for (const key of GAMES) expect(feedKeys()).not.toContain(key);

    expect(words('first-week-day')).toBe('Day 1 of 7');
    expect(words('first-week-title')).toBe('First meal logged');
    expect(words('first-week-next')).toBe("Coming on day 4: Today's giftCan't wait? Open it now");
    const beads = [1, 2, 3, 4, 5, 6, 7].map((d) => String(screen.getByTestId(`first-week-day-${d}`).props.accessibilityLabel));
    expect(beads).toEqual([
      'Day 1, Your first meal, done',
      'Day 2, Cook this',
      'Day 3, Ask Coach',
      "Day 4, Today's gift, comes on day 4",
      'Day 5, Craving Flip',
      'Day 6, Food and feel',
      'Day 7, Trophies and Week Wrapped, comes on day 7',
    ]);
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it('never meets a new person with a low score or an empty garden', async () => {
    await startedDaysAgo(0);
    await renderHome([]);
    expect(words('first-week-title')).toBe('Your first win');
    for (const key of ['score', 'garden', 'stats']) expect(feedKeys()).not.toContain(key);
    await screen.unmount();
    // One meal in: the garden has something in it, and the score waits for a few days.
    await renderHome([eat(TODAY)]);
    expect(feedKeys()).toContain('garden');
    expect(feedKeys()).not.toContain('score');
    await screen.unmount();
    await renderHome([eat(TODAY), eat(addDays(TODAY, -1)), eat(addDays(TODAY, -2))]);
    expect(feedKeys()).toContain('score');
  });

  it("points at the day's thing, goes there, and ticks it off once it's been opened", async () => {
    await startedDaysAgo(1);
    await renderHome();
    expect(words('first-week-when')).toBe('Worth a try today');
    expect(words('first-week-title')).toBe('Dinner is handled');
    // Dinner is asked once: here, not on its own card as well.
    expect(screen.queryByTestId('dinner-ask')).toBeNull();
    await fireEvent.press(screen.getByTestId('first-week-try'));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/eat', params: { when: 'tonight' } });

    await act(async () => noteTried('dinner'));
    expect(words('first-week-when')).toBe('You gave it a try');
    expect(String(screen.getByTestId('first-week-day-2').props.accessibilityLabel)).toBe('Day 2, Dinner is handled, done');
    expect((await stored()).tried).toEqual(['dinner']);
  });

  it('looks ahead and back with a tap on any day', async () => {
    await startedDaysAgo(2);
    await renderHome();
    expect(words('first-week-title')).toBe('Ask Coach');
    await fireEvent.press(screen.getByTestId('first-week-day-6'));
    expect(words('first-week-when')).toBe('Day 6');
    expect(words('first-week-title')).toBe('Why do I feel like this?');
    // It's open already, so it can be opened from here.
    await fireEvent.press(screen.getByTestId('first-week-try'));
    expect(router.push).toHaveBeenLastCalledWith('/why');
    await fireEvent.press(screen.getByTestId('first-week-day-4'));
    expect(words('first-week-when')).toBe('Comes tomorrow');
    expect(screen.queryByTestId('first-week-try')).toBeNull();
    // Its own button says it, so the gift below doesn't say it again.
    expect(screen.queryByTestId('first-week-next')).toBeNull();
    expect(screen.getByTestId('first-week-open-now')).toBeTruthy();
  });

  it("opens the games early with their own celebration, for someone who can't wait", async () => {
    await startedDaysAgo(0);
    await renderHome([eat(TODAY)], man);
    await fireEvent.press(screen.getByTestId('first-week-open-now'));
    expect(screen.getByTestId('unlock-moment')).toBeTruthy();
    expect(words('unlock-eyebrow')).toBe('Opened early');
    expect(words('unlock-title')).toBe("New: Today's gift");
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'quests', early: true });
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);

    await fireEvent.press(screen.getByTestId('unlock-later'));
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(feedKeys()).toEqual(expect.arrayContaining(['gift']));
    // What just came is right there, first.
    expect(feedKeys()[0]).toBe('gift');
    expect(words('first-week-next')).toContain('Coming on day 7: Trophies and Week Wrapped');
    expect(await stored()).toEqual(expect.objectContaining({ early: ['quests'], seen: ['quests'] }));
  });

  it('celebrates the daily gift on day 4', async () => {
    await startedDaysAgo(3);
    await renderHome([eat(TODAY)], man);
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('Day 4 unlock');
    expect(words('unlock-title')).toBe("New: Today's gift");
    expect(words('unlock-try')).toBe("See today's gift");
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('unlock-try'));
    // Straight to the gift, wherever its card is on Home.
    expect(router.push).toHaveBeenCalledWith('/rewards');
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'quests', early: false });
    expect(words('first-week-when')).toBe('New today');
    expect(words('first-week-title')).toBe("Today's gift");
    expect(feedKeys()[0]).toBe('gift');
    expect((await stored()).seen).toEqual(['quests']);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it('finishes the week on day 7 with a trophy', async () => {
    await startedDaysAgo(6, { seen: ['quests'] });
    await renderHome([eat(TODAY), eat(addDays(TODAY, -1)), eat(addDays(TODAY, -3)), eat(addDays(TODAY, -5))], { ...man, displayName: 'Sam' });
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('First week done');
    expect(words('unlock-title')).toBe('You did your first week, Sam!');
    expect(words('unlock-grad-days')).toBe('You showed up on 4 days this week.');
    expect(screen.getByTestId('unlock-row-wrapped')).toBeTruthy();
    expect(words('unlock-try')).toBe('See my rewards');
    await fireEvent.press(screen.getByTestId('unlock-later'));
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'wrapped', early: false });
    expect(track).toHaveBeenCalledWith('first_week_done', { early: 0 });
    expect((await stored()).graduated).toBe(true);
    expect(words('first-week-title')).toBe('Your first week is done');
    expect(screen.queryByTestId('first-week-next')).toBeNull();
    expect(screen.queryByTestId('first-week-hide')).toBeNull();
    expect(feedKeys()).toContain('gift');
  });

  it('counts the first seven days, not the last seven, when the moment comes the morning after', async () => {
    await startedDaysAgo(7, { seen: ['quests'] });
    await renderHome([1, 2, 3, 4, 5, 6, 7].map((n) => eat(addDays(TODAY, -n))), man);
    await waitForUnlock();
    expect(words('unlock-grad-days')).toBe('You showed up every single day.');
  });

  it('lists both games when someone comes back after day 7', async () => {
    await startedDaysAgo(8);
    await renderHome([eat(TODAY)], man);
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('First week done');
    expect(screen.getByTestId('unlock-row-quests')).toBeTruthy();
    expect(screen.getByTestId('unlock-row-wrapped')).toBeTruthy();
  });

  it('puts the tour away, with everything open, for someone who knows their way around', async () => {
    await startedDaysAgo(0);
    await renderHome([eat(TODAY)], man);
    expect(words('first-week-hide')).toBe('I know my way around, hide this');
    await fireEvent.press(screen.getByTestId('first-week-hide'));
    expect(screen.queryByTestId('first-week-card')).toBeNull();
    expect(feedKeys()).toEqual(expect.arrayContaining(['gift', 'power', 'cook']));
    // The score still waits until it's fair.
    expect(feedKeys()).not.toContain('score');
    expect(track).toHaveBeenCalledWith('first_week_skipped', { day: 1 });
    expect((await stored()).skipped).toBe(true);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it("keeps a game that had already opened in someone's old first week", async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ start: addDays(TODAY, -2), early: [], earlyOn: null, seen: ['quests', 'coach'], graduated: false, skipped: false }));
    await renderHome([eat(TODAY)], man);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(feedKeys()).toContain('gift');
    expect(words('first-week-next')).toContain('Coming on day 7');
  });

  it('with Reduce Motion, the gift is simply open', async () => {
    setReduceMotion(true);
    await startedDaysAgo(3);
    await renderHome();
    await waitForUnlock();
    expect(words('unlock-title')).toBe("New: Today's gift");
    await fireEvent.press(screen.getByTestId('unlock-try'));
    expect(feedKeys()).toContain('gift');
  });
});

describe('Starting and carrying the first week (Stage 54)', () => {
  it('starts day 1 when setup is revealed, and never starts over', async () => {
    await cacheProfile(profile);
    const first = await render(<RevealStep />);
    await flush();
    expect(await stored()).toEqual(newFirstWeek(TODAY));
    expect(track).toHaveBeenCalledWith('first_week_started');
    await first.unmount();

    jest.setSystemTime(new Date('2026-12-02T18:00:00Z'));
    await render(<RevealStep />);
    await flush();
    expect((await stored()).start).toBe(TODAY);
    expect((track as jest.Mock).mock.calls.filter(([e]) => e === 'first_week_started')).toHaveLength(1);
  });

  it("moves a guest's first week to the account they join, unless the account came first", async () => {
    const guest = newFirstWeek(TODAY);
    await AsyncStorage.setItem('net-ai/first-week/v1/guest-1', JSON.stringify(guest));
    await moveFirstWeek('guest-1', 'user-1', `${TODAY}T18:00:00.000Z`);
    expect(await stored()).toEqual(guest);
    expect(await AsyncStorage.getItem('net-ai/first-week/v1/guest-1')).toBeNull();
    expect(firstWeekStore.get()).toEqual({ userId: 'user-1', record: guest });

    await AsyncStorage.clear();
    await AsyncStorage.setItem('net-ai/first-week/v1/guest-1', JSON.stringify(guest));
    await moveFirstWeek('guest-1', 'user-1', '2026-06-01T18:00:00.000Z');
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    expect(firstWeekStore.get()).toEqual({ userId: 'user-1', record: null });
  });
});
