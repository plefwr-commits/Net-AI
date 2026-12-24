// Stage 54: the first week on Home. Day 1 is the basics with "Your first week"
// leading; each day after opens something new with a vault that pops open;
// one thing a day can open early; everything can open at once; day 7 is a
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
import { clearFirstWeek, firstWeekStore, moveFirstWeek } from '@/firstWeek/firstWeek.ts';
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
import { weekDoneStore } from '@/quests/questState.ts';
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
/** Cook this is a card on a man's Today; a woman's is inside "What should I eat?". */
const man: Profile = { ...profile, sex: 'male' };
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|skip(ped)?|guilt|cheat)\b/i;
const seen = { milestones: ['first_meal', 'first_protein_hit'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
// Monday 2026-11-30, noon in Chicago.
const TODAY = '2026-11-30';
const KEY = 'net-ai/first-week/v1/user-1';
/** Cards that wait for their day in the first week. */
const WAITING = ['quests', 'challenge', 'power', 'score', 'cook', 'garden', 'feel', 'crew', 'muscle', 'wrapped', 'season'];

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function quietToasts() {
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    weekDoneStore.set(null);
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
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  await clearRecovery('user-1', { erase: true });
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
    expect(feedKeys()).toEqual(expect.arrayContaining(['quests', 'power', 'cook', 'stats']));
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it('starts day 1 with the basics, and "Your first week" leading', async () => {
    await startedDaysAgo(0);
    await renderHome();
    expect(feedKeys()[0]).toBe('firstWeek');
    for (const key of WAITING) expect(feedKeys()).not.toContain(key);
    expect(feedKeys()).toContain('stats');
    expect(screen.queryByTestId('coach-open')).toBeNull();
    // The rings, the protein line and the streak are all there.
    expect(screen.getByTestId('protein-line')).toBeTruthy();
    expect(screen.getByTestId('streak')).toBeTruthy();

    expect(words('first-week-day')).toBe('Day 1 of 7');
    expect(words('first-week-title')).toBe('Day 1: your first win');
    expect(words('first-week-next')).toContain('Tomorrow: Quests');
    expect(screen.getByTestId('first-week-node-1-today')).toBeTruthy();
    for (let d = 2; d <= 7; d += 1) expect(screen.getByTestId(`first-week-node-${d}-locked`)).toBeTruthy();
    expect(screen.getByTestId('first-week-node-3-locked').props.accessibilityLabel).toBe('Day 3, Ask Coach, opens on day 3');
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
    expect(text()).not.toMatch(BANNED);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it("opens tomorrow's thing early with its own celebration, once a day", async () => {
    await startedDaysAgo(0);
    await renderHome();
    await fireEvent.press(screen.getByTestId('first-week-open-now'));
    expect(screen.getByTestId('unlock-moment')).toBeTruthy();
    expect(words('unlock-eyebrow')).toBe('Opened early');
    expect(words('unlock-title')).toBe('New: Quests');
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'quests', early: true });
    expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);

    await fireEvent.press(screen.getByTestId('unlock-later'));
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(feedKeys()).toEqual(expect.arrayContaining(['quests', 'challenge']));
    expect(screen.getByTestId('first-week-node-2-open')).toBeTruthy();
    expect(screen.queryByTestId('first-week-open-now')).toBeNull();
    expect(words('first-week-opened-early')).toBe('Opened early. The next one opens tomorrow.');
    expect(words('first-week-next')).toContain('Day 3: Ask Coach');
    expect(await stored()).toEqual(expect.objectContaining({ early: ['quests'], earlyOn: TODAY, seen: ['quests'] }));
  });

  it('celebrates everything that opened while they were away, all at once', async () => {
    await startedDaysAgo(2);
    await renderHome();
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('Day 3 unlock');
    expect(words('unlock-title')).toBe('2 new things just opened');
    expect(screen.getByTestId('unlock-row-quests')).toBeTruthy();
    expect(screen.getByTestId('unlock-row-coach')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);

    await fireEvent.press(screen.getByTestId('unlock-go'));
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'quests', early: false });
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'coach', early: false });
    expect(screen.getByTestId('coach-open')).toBeTruthy();
    expect(words('first-week-title')).toBe('New today: Ask Coach');
    expect((await stored()).seen).toEqual(['quests', 'coach']);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it("takes them straight to a single new thing", async () => {
    await startedDaysAgo(3, { seen: ['quests', 'coach'] });
    await renderHome();
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('Day 4 unlock');
    expect(words('unlock-title')).toBe('New: Craving Flip and Power Up');
    expect(words('unlock-try')).toBe('Flip a craving');
    await fireEvent.press(screen.getByTestId('unlock-try'));
    expect(router.push).toHaveBeenCalledWith('/swap');
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
    expect(feedKeys()).toEqual(expect.arrayContaining(['power', 'score']));
    expect(feedKeys()).not.toContain('cook');
  });

  it('finishes the week on day 7 with a trophy', async () => {
    await startedDaysAgo(6, { seen: ['quests', 'coach', 'power', 'cook', 'feel'] });
    await renderHome([eat(TODAY), eat(addDays(TODAY, -1)), eat(addDays(TODAY, -3)), eat(addDays(TODAY, -5))], { ...man, displayName: 'Sam' });
    await waitForUnlock();
    expect(words('unlock-eyebrow')).toBe('First week done');
    expect(words('unlock-title')).toBe('You did your first week, Sam!');
    expect(words('unlock-grad-days')).toBe('You showed up on 4 days this week.');
    expect(screen.getByTestId('unlock-row-wrapped')).toBeTruthy();
    expect(words('unlock-try')).toBe('See my season');
    await fireEvent.press(screen.getByTestId('unlock-later'));
    expect(track).toHaveBeenCalledWith('first_week_unlocked', { key: 'wrapped', early: false });
    expect(track).toHaveBeenCalledWith('first_week_done', { early: 0 });
    expect((await stored()).graduated).toBe(true);
    expect(words('first-week-title')).toBe('Your first week is done');
    expect(screen.queryByTestId('first-week-next')).toBeNull();
    for (const key of ['quests', 'power', 'cook']) expect(feedKeys()).toContain(key);
  });

  it("opens Cook this where it is: its own ideas for a man, What should I eat? for a woman", async () => {
    await startedDaysAgo(4, { seen: ['quests', 'coach', 'power'] });
    await renderHome();
    await waitForUnlock();
    expect(words('unlock-title')).toBe('New: Cook this and your garden');
    await fireEvent.press(screen.getByTestId('unlock-try'));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/eat', params: { when: 'now' } });
    expect(feedKeys()).toContain('garden');
    expect(feedKeys()).not.toContain('cook');
    await fireEvent.press(screen.getByTestId('first-week-today'));
    expect(router.push).toHaveBeenCalledTimes(2);
    await screen.unmount();
    (router.push as jest.Mock).mockClear();
    await renderHome([eat(TODAY)], man);
    await fireEvent.press(screen.getByTestId('first-week-today'));
    expect(router.push).toHaveBeenLastCalledWith('/ideas');
    expect(feedKeys()).toContain('cook');
  });

  it('opens everything at once', async () => {
    await startedDaysAgo(0);
    await renderHome([eat(TODAY)], man);
    await fireEvent.press(screen.getByTestId('first-week-everything'));
    expect(screen.queryByTestId('first-week-card')).toBeNull();
    expect(screen.getByTestId('coach-open')).toBeTruthy();
    expect(feedKeys()).toEqual(expect.arrayContaining(['quests', 'power', 'cook']));
    expect(track).toHaveBeenCalledWith('first_week_skipped', { day: 1 });
    expect((await stored()).skipped).toBe(true);
    await settle();
    expect(screen.queryByTestId('unlock-moment')).toBeNull();
  });

  it('with Reduce Motion, the vault is simply open', async () => {
    setReduceMotion(true);
    await startedDaysAgo(1);
    await renderHome();
    await waitForUnlock();
    expect(words('unlock-title')).toBe('New: Quests');
    expect(words('unlock-try')).toBe('See my quests');
    await fireEvent.press(screen.getByTestId('unlock-try'));
    expect(router.push).not.toHaveBeenCalled();
    expect(feedKeys()).toContain('quests');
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
