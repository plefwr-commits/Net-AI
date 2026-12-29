// Better help 2: perimenopause. Hot flashes, night sweats, achy joints and a
// foggy head, what each day had, and what goes with them. All of it stays on the
// phone, none of it is sent or tracked, and only someone who chose this help
// sees it.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import { addDays } from '@core/days.ts';
import type { FeelGoodDay, FeelLevel } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { ChangeDay } from '@core/perimenopause.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearFeelGood, feelGoodStore, type FeelGoodData } from '@/feelGood/feelGood.ts';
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
import { changeNow } from '@/perimenopause/changeNow.ts';
import { changeStore, clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { CycleScreen } from '@/screens/cycle/CycleScreen.tsx';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { MealsScreen } from '@/screens/plates/MealsScreen.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[-\u{F0000}-\u{FFFFD}]/gu, '');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|cure|treats)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
const TODAY = '2026-11-30';
const KEY = 'net-ai/perimenopause/v1/user-1';
const back = (n: number) => addDays(TODAY, -n);
const day = (n: number, over: Partial<ChangeDay> = {}): ChangeDay => ({ date: back(n), flashes: 0, signs: [], had: [], not: [], ...over });
const man = { ...profile, sex: 'male' as const };
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };

/** What they answered and chose is never tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/sleep-|energy-|mood-|craving|sweet|perimenopause|baby|feel_good|calm-|rough/i);
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/flash|sweats|caffeine|alcohol|spicy|menopause/i);
}

const answers = (date: string, level: FeelLevel, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date, sleep: level, energy: level, mood: level, calm: level, gut: level, craving: null, at: `${date}T15:00:00.000Z`, ...over });

async function put(over: Partial<FeelGoodData>) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: ['perimenopause'], asked: true, days: [], ...over }));
}

async function putDays(days: ChangeDay[]) {
  await act(async () => changeStore.set({ userId: 'user-1', days }));
}

async function putCycle(starts: string[]) {
  await act(async () => cycleStore.set({ ...cycleStore.get(), userId: 'user-1', on: true, starts }));
}

const openPage = async (who: typeof profile = profile, meals: MealRecord[] = []) => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'perimenopause' });
  await open(<HelpScreen />, who, meals);
};

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

const on = (id: string) => (screen.getByTestId(id).props.accessibilityState as { selected?: boolean; checked?: boolean }) ?? {};
const isOn = (id: string) => on(id).selected === true || on(id).checked === true;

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

async function renderHome(meals: MealRecord[] = [], who = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

async function open(node: ReactElement, who: typeof profile = profile, meals: MealRecord[] = []) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals, recentWorkouts: [] },
    status: 'ready',
    loads: 1,
  });
  await cacheProfile(who);
  await render(node);
  await flush();
}

async function answer(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
  await flush();
}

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
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCycle('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
  await clearChanges('user-1', { erase: true });
  await put({});
});

afterEach(() => {
  jest.useRealTimers();
});

describe('The daily check-in, with help for perimenopause (Better help 2)', () => {
  it('asks about hot flashes, nights and what the day had, and answers with something cool', async () => {
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4');
    expect(words('feel-good-ask')).toBe('How does your body feel?');
    // She doesn't follow her cycle, so nothing asks about a period.
    expect(screen.queryByTestId('feel-good-started')).toBeNull();
    expect(screen.queryByTestId('feel-good-sign-cramps')).toBeNull();
    expect(words('feel-good-body-next')).toBe('None of these');
    expect(screen.queryByTestId('feel-good-flashes-value')).toBeNull();
    await press('feel-good-sign-flashes', 'feel-good-flashes-more', 'feel-good-flashes-more', 'feel-good-sign-sweats', 'change-had-alcohol');
    expect(words('feel-good-flashes-value')).toBe('3');
    expect(words('feel-good-body-next')).toBe('Next');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    await press('feel-good-body-next', 'feel-good-craving-none');
    expect(changeStore.get().days).toEqual([{ date: TODAY, flashes: 3, signs: ['sweats'], had: ['alcohol'], not: [] }]);
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').days).toHaveLength(1);
    // Her cycle isn't followed, so nothing is written there.
    expect(cycleStore.get().symptoms).toEqual([]);
    expect(words('feel-good-answer')).toBe('Something cool today');
    expect(screen.getByTestId('change-card')).toBeTruthy();
    expectNothingSent();
  });

  it('keeps a day with none of it, which counts as much as the others', async () => {
    await renderHome();
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4', 'body-next', 'craving-none');
    expect(changeStore.get().days).toEqual([day(0)]);
    expect(screen.queryByTestId('change-card')).toBeNull();
  });

  it('marks what her logged meals seem to have, and one tap takes it back for good', async () => {
    await renderHome([meal({ id: 'm-latte', foodName: 'Iced latte', loggedAt: '2026-11-30T14:00:00.000Z' })]);
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4');
    expect(isOn('change-had-caffeine')).toBe(true);
    expect(words('change-had-spotted')).toBe('Marked from the meals you logged. Tap to change it.');
    await press('change-had-caffeine');
    expect(isOn('change-had-caffeine')).toBe(false);
    expect(screen.queryByTestId('change-had-spotted')).toBeNull();
    await answer('body-next', 'craving-none');
    expect(changeStore.get().days).toEqual([day(0, { not: ['caffeine'] })]);
  });

  it('asks about both when she follows her cycle too, on one screen', async () => {
    await putCycle([back(10)]);
    await renderHome();
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4');
    await press('feel-good-sign-flashes', 'feel-good-sign-cramps', 'feel-good-body-next');
    expect(changeStore.get().days[0]).toMatchObject({ date: TODAY, flashes: 1 });
    expect(cycleStore.get().symptoms).toEqual([{ date: TODAY, kinds: ['cramps'] }]);
  });

  it('asks none of it without this help, and waits while she is pregnant or breastfeeding', async () => {
    await put({ topics: [] });
    await renderHome();
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 6');
    await screen.unmount();
    await put({});
    await putDays([day(1, { flashes: 3 })]);
    await renderHome([], pregnant);
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 6');
    expect(screen.queryByTestId('change-card')).toBeNull();
  });
});

describe('A hot flash, one tap from Today (Better help 2)', () => {
  it('counts it, says something kind, and takes it back', async () => {
    await putDays([day(1, { flashes: 2 })]);
    await renderHome();
    expect(words('change-count')).toBe('No hot flashes noted today');
    expect(words('change-week')).toBe('Hot flashes or night sweats on 1 of the last 7 days.');
    await press('change-add');
    expect(words('change-count')).toBe('1 hot flash today');
    expect(words('change-kind')).toBe('Noted. Most pass in a few minutes.');
    await press('change-add');
    expect(words('change-count')).toBe('2 hot flashes today');
    // The tap says nothing about what the day had, so that's still unanswered.
    expect(changeStore.get().days[0]).toEqual({ date: TODAY, flashes: 2, signs: [], had: null, not: [] });
    await press('change-breathe');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/breathe', params: { kind: 'quick' } });
    await press('change-undo');
    expect(words('change-count')).toBe('1 hot flash today');
    await press('change-undo');
    expect(screen.queryByTestId('change-undo')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(words('change-card')).not.toMatch(BANNED);
    await press('change-open');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/help', params: { topic: 'perimenopause' } });
    expectNothingSent();
  });

  it('only shows in a week that has had one, and with the check-in on', async () => {
    await putDays([day(8, { flashes: 4 }), day(1, { signs: ['achy'] })]);
    await renderHome();
    expect(screen.queryByTestId('change-card')).toBeNull();
    await screen.unmount();
    await putDays([day(1, { signs: ['sweats'] })]);
    await renderHome();
    expect(screen.getByTestId('change-card')).toBeTruthy();
    await screen.unmount();
    await put({ on: false });
    await renderHome();
    expect(screen.queryByTestId('change-card')).toBeNull();
  });
});

describe('Food on a hot day (Better help 2)', () => {
  it('suggests cool dishes, says why, and leaves spicy ones out', async () => {
    await put({ days: [answers(TODAY, 4)] });
    await putDays([day(0, { flashes: 2 })]);
    await open(<FoodsTodayScreen />);
    expect(words('foods-answer')).toContain('Something cool today');
    expect(text()).toContain('Cool and quick to put together.');
    expect(screen.queryByTestId(/^foods-dish-(tandoori|gochujang|jerk|spicy)/)).toBeNull();
    expectNothingSent();
  });
});

describe('The perimenopause page (Better help 2)', () => {
  it('starts with today and an honest wait: nothing is compared before two weeks', async () => {
    await openPage();
    expect(words('change-learning-days')).toBe('0 of 14 days');
    expect(screen.queryByTestId('change-picture')).toBeNull();
    expect(screen.queryByTestId('change-often')).toBeNull();
    await press('change-add', 'change-sign-achy', 'change-had-none');
    expect(changeStore.get().days).toEqual([{ date: TODAY, flashes: 1, signs: ['achy'], had: [], not: [] }]);
    expect(isOn('change-had-none')).toBe(true);
    expect(words('change-learning-days')).toBe('1 of 14 days');
    expect(screen.getByTestId('change-picture')).toBeTruthy();
    // Saying what the day had takes "None of these" back.
    await press('change-had-spicy');
    expect(isOn('change-had-none')).toBe(false);
    expect(changeStore.get().days[0].had).toEqual(['spicy']);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('counts a coffee logged after she answered, until she says otherwise', async () => {
    await putDays([day(0)]);
    await openPage(profile, [meal({ id: 'm-latte', foodName: 'Iced latte', loggedAt: '2026-11-30T17:00:00.000Z' })]);
    expect(isOn('change-had-caffeine')).toBe(true);
    expect(isOn('change-had-none')).toBe(false);
    await press(`change-day-${TODAY}`);
    expect(text()).toContain('Had: caffeine');
    // Still marked after her days change: the meals can be read again.
    await press('change-add');
    expect(isOn('change-had-caffeine')).toBe(true);
    await press('change-undo');
    await press('change-had-caffeine');
    expect(changeStore.get().days[0]).toEqual(day(0, { not: ['caffeine'] }));
    expect(text()).not.toContain('Had: caffeine');
  });

  it('shows her days, and says each one in words', async () => {
    await put({ days: [answers(back(1), 2)] });
    await putDays([day(0, { flashes: 1 }), day(1, { flashes: 4, signs: ['sweats'], had: ['alcohol'] }), day(2)]);
    await openPage();
    expect(words('change-average')).toBe('Hot flashes this week: 1.7 a day on average.');
    expect(screen.getByTestId(`change-day-${back(1)}`).props.accessibilityLabel).toBe('Sun, Nov 29: 4 hot flashes, night sweats, sleep: light. Had: alcohol');
    expect(screen.getByTestId(`change-day-${back(2)}`).props.accessibilityLabel).toBe('Sat, Nov 28: No hot flashes');
    expect(screen.getByTestId(`change-day-${back(5)}`).props.accessibilityLabel).toBe('Wed, Nov 25: Nothing noted');
    await press(`change-day-${back(1)}`);
    expect(words('change-day-words')).toBe('Sun, Nov 29: 4 hot flashes, night sweats, sleep: light');
    await press(`change-day-${back(1)}`);
    expect(words('change-day-words')).toContain('Tap a day to see it.');
  });

  it('says what goes with them, what does not, and that it can be chance', async () => {
    await putDays(Array.from({ length: 28 }, (_, n) => day(n, n % 3 === 0 ? { flashes: 4, had: ['caffeine', 'alcohol'] } : { flashes: 1, had: n % 2 ? ['caffeine', 'spicy'] : ['caffeine'] })));
    await openPage();
    expect(words('change-verdict-alcohol')).toBe('You have more on days with alcohol.');
    expect(screen.getByTestId('change-with-alcohol').props.accessibilityLabel).toBe('With it: 4 a day');
    expect(screen.getByTestId('change-without-alcohol').props.accessibilityLabel).toBe('Without: 1 a day');
    expect(words('change-verdict-caffeine')).toBe('You have it most days, so there is little to compare.');
    expect(screen.queryByTestId('change-with-caffeine')).toBeNull();
    // What she'd want to know comes first.
    expect(screen.getAllByTestId(/^change-learned-/)[0].props.testID).toBe('change-learned-alcohol');
    expect(words('change-learned')).toContain('not what caused it');
    expect(words('change-learned')).toContain('A night sweat counts as one here.');
    // It never tells her what to stop having.
    expect(words('change-learned')).not.toMatch(/\b(avoid|stop|cut|quit|should)\b/i);
  });

  it('leaves spicy dishes out until her own days say they make no difference', async () => {
    // Her plates, a tap away from this page.
    await openPage();
    expect(screen.getByTestId('help-meals')).toBeTruthy();
    await screen.unmount();
    const dishes = () => screen.getAllByTestId(/^plate-dish-/).map((n) => n.props.testID as string);
    const seenDishes = new Set<string>();
    for (let n = 0; n < 7; n++) {
      jest.setSystemTime(new Date(`2026-11-${30 - n}T18:00:00Z`));
      await open(<MealsScreen />);
      dishes().forEach((d) => seenDishes.add(d));
      await screen.unmount();
    }
    expect(seenDishes.size).toBeGreaterThan(12);
    expect([...seenDishes].filter((d) => /tandoori|gochujang|jerk|spicy/.test(d))).toEqual([]);
    // Two weeks each way with the same number of hot flashes: spicy food is fine for her.
    jest.setSystemTime(new Date('2026-11-30T18:00:00Z'));
    const same = Array.from({ length: 28 }, (_, n) => day(n, { flashes: n % 3, had: n % 2 ? ['spicy'] : [] }));
    const now = (days: ChangeDay[]) => changeNow({ days, meals: [], timeZone: 'America/Chicago', today: TODAY });
    expect(now(same)).toMatchObject({ mildToday: false, mildPage: false });
    expect(now([day(0, { flashes: 1 })])).toMatchObject({ mildToday: true, mildPage: true });
    // When they do go together, the dishes stay mild on a quiet day too.
    const linked = Array.from({ length: 28 }, (_, n) => day(n, n % 2 ? { flashes: 4, had: ['spicy'] } : {}));
    expect(now(linked)).toMatchObject({ hotDays: 3, mildToday: true, mildPage: true });
  });

  it('says there are treatments when a week has a lot of them', async () => {
    await putDays([0, 1, 2, 3].map((n) => day(n, { flashes: 1 })));
    await openPage();
    expect(screen.queryByTestId('change-often')).toBeNull();
    await putDays([0, 1, 2, 3, 4].map((n) => day(n, n === 4 ? { signs: ['sweats'] } : { flashes: 1 })));
    expect(words('change-often')).toContain('You do not have to just put up with it');
    expect(words('change-often')).toContain('Hot flashes or night sweats came on 5 of the last 7 days.');
    expect(words('change-often')).toContain('There are treatments that help, with hormones and without.');
  });

  it('counts from her last period, and sends bleeding after a year without one to a doctor', async () => {
    await openPage();
    expect(words('change-periods')).toContain('Note the day one starts');
    await act(async () => cycleStore.set({ ...cycleStore.get(), userId: 'user-1', starts: ['2026-09-01'] }));
    expect(words('change-period-last')).toBe('Your last one started Sep 1, 2026, 90 days ago.');
    expect(words('change-periods')).toContain('Twelve months in a row');
    await act(async () => cycleStore.set({ ...cycleStore.get(), starts: ['2025-11-01'] }));
    expect(words('change-periods')).toContain('that is 12 months or more');
    await act(async () => cycleStore.set({ ...cycleStore.get(), starts: [back(2), '2025-11-01'] }));
    expect(words('change-bled')).toContain('Call your doctor and tell them, even if it was light.');
    await press('change-cycle');
    expect(router.push).toHaveBeenCalledWith('/cycle');
  });

  it('offers to start for someone who opened it from a link, with what it does', async () => {
    await put({ topics: [] });
    await openPage();
    expect(screen.queryByTestId('change-today')).toBeNull();
    expect(words('help-offer')).toContain('Your answers and choices stay on this phone.');
    await press('help-keep');
    expect(feelGoodStore.get().topics).toEqual(['perimenopause']);
    expect(screen.getByTestId('change-today')).toBeTruthy();
    expect(screen.queryByTestId('help-offer')).toBeNull();
    expect(words('help-kept')).toBe('It is on your Health tab now.');
  });

  it('tracks nothing and offers nothing to a man, or while she is pregnant or breastfeeding', async () => {
    for (const who of [man, pregnant]) {
      await put({ topics: [] });
      await openPage(who);
      expect(screen.getByTestId('help-tips')).toBeTruthy();
      expect(screen.queryByTestId('change-today')).toBeNull();
      expect(screen.queryByTestId('help-offer')).toBeNull();
      await screen.unmount();
    }
  });
});

describe('The Health tab and cycle mode, with help for perimenopause (Better help 2)', () => {
  it("says how the week has been on the topic's row", async () => {
    await open(<HealthScreen />);
    expect(words('health-topic-perimenopause')).toContain('Hot flashes, better nights and strong bones.');
    await putDays([day(0, { flashes: 1 }), day(3, { signs: ['sweats'] })]);
    expect(words('health-topic-perimenopause')).toContain('Hot flashes or night sweats on 2 of the last 7 days.');
  });

  it('counts a long wait instead of asking for a missing date, and only for someone who chose this help', async () => {
    await putCycle(['2026-08-02']);
    await renderHome();
    expect(words('cycle-since')).toContain('120 days since your last period');
    expect(screen.getByTestId('cycle-started')).toBeTruthy();
    await screen.unmount();
    await open(<CycleScreen />);
    expect(words('cycle-since')).toContain('120 days since your last period');
    expect(words('cycle-care')).toContain('Any bleeding after 12 months without a period.');
    // A period that stops is no surprise in these years.
    expect(words('cycle-care')).not.toContain('periods that stop');
    await screen.unmount();
    await put({ topics: [] });
    await open(<CycleScreen />);
    expect(screen.queryByTestId('cycle-since')).toBeNull();
    expect(words('cycle-care')).toContain('periods that stop');
  });

  it('says to call a doctor about bleeding after a year, whoever it is', async () => {
    await put({ topics: [] });
    await putCycle([back(1), '2025-10-01']);
    await renderHome();
    expect(words('cycle-bled')).toContain('Call your doctor');
    await screen.unmount();
    await open(<CycleScreen />);
    expect(screen.getByTestId('cycle-bled')).toBeTruthy();
  });
});

describe('Her days stay hers (Better help 2)', () => {
  it('come back after the app closes, and go with the account', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ days: [day(0, { flashes: 2 }), { date: 'nonsense' }] }));
    await clearChanges('user-1', { erase: false });
    await openPage();
    expect(words('change-count')).toBe('2 hot flashes today');
    expect(changeStore.get().days).toHaveLength(1);
    await screen.unmount();
    await clearChanges('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    expect(changeStore.get()).toEqual({ userId: null, days: [] });
  });
});
