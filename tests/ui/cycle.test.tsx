// Stage 47: cycle-aware mode on Home, its own screen, and the Health tab.
// Nothing about it is ever sent, not even as an analytics event, and it is
// paused while pregnant or breastfeeding.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearCycle, type CycleData, cycleStore } from '@/cycle/cycle.ts';
import { shoppingStore } from '@/cook/shoppingList.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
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
import { cacheProfile } from '@/profile/profile.ts';
import { weekDoneStore } from '@/quests/questState.ts';
import { CycleScreen } from '@/screens/cycle/CycleScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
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
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|fertile|birth control pill)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
const TODAY = '2026-11-30';
const KEY = 'net-ai/cycle/v1/user-1';
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };

/** With the daily check-in off, the cycle card asks how they feel by itself. */
async function checkinOff() {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: false, topics: [], asked: false, days: [] }));
}

/** Nothing about the mode is ever tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/cycle|period|phase|symptom|cramp|luteal|follicular|ovulation/i);
}

async function putCycle(over: Partial<CycleData>) {
  await act(async () => cycleStore.set({ userId: 'user-1', on: true, cycleDays: 28, periodDays: 5, starts: [], symptoms: [], note: false, ...over }));
}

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

async function renderHome(meals: MealRecord[] = [], who = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

async function openScreen(who = profile) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: [], recentWorkouts: [] },
    status: 'ready',
    loads: 1,
  });
  await cacheProfile(who);
  await render(<CycleScreen />);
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
  shoppingStore.set({ userId: null, items: [] });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('The cycle card on Home (Stage 47)', () => {
  it('only shows once the mode is on, and never while pregnant or breastfeeding', async () => {
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(screen.queryByTestId('cycle-card')).toBeNull();
    await putCycle({ on: false, starts: ['2026-11-20'] });
    expect(screen.queryByTestId('cycle-card')).toBeNull();
    await screen.unmount();

    await putCycle({ starts: ['2026-11-20'] });
    await renderHome([], pregnant);
    expect(screen.queryByTestId('cycle-card')).toBeNull();
  });

  it('shows the ring with today, the phase, the next period, what it is like and its two foods', async () => {
    await checkinOff();
    await putCycle({ starts: ['2026-11-20'] });
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(screen.getByTestId('cycle-card')).toBeTruthy();
    expect(words('cycle-day')).toBe('Day 11');
    expect(words('cycle-phase')).toBe('Follicular');
    expect(words('cycle-next')).toBe('Next period in about 18 days');
    expect(screen.getByTestId('cycle-ring').props.accessibilityLabel).toBe('Cycle day 11, follicular phase');
    expect(screen.getByTestId('cycle-ring-today')).toBeTruthy();
    expect(words('cycle-what')).toBe('Energy usually climbs as your period ends. A great time to try something new.');
    expect(text()).toContain('Fresh produce');
    expect(words('cycle-symptoms')).toContain('How do you feel today?');
    expect(screen.getByTestId('cycle-started')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('starts a new cycle with "Period started today", and the ring jumps to day 1', async () => {
    await putCycle({ starts: ['2026-11-01'] });
    await renderHome([]);
    expect(words('cycle-phase')).toBe('Luteal');
    expect(words('cycle-next')).toBe('Your period could start any day');
    await fireEvent.press(screen.getByTestId('cycle-started'));
    await flush();
    expect(cycleStore.get().starts).toEqual([TODAY, '2026-11-01']);
    expect(words('cycle-saved')).toBe('Saved. A new cycle starts on your ring.');
    expect(words('cycle-day')).toBe('Day 1');
    expect(words('cycle-phase')).toBe('Period');
    expect(words('cycle-next')).toBe('Period day 1');
    expect(screen.queryByTestId('cycle-started')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').starts).toEqual([TODAY, '2026-11-01']);
    expectNothingSent();
  });

  it('keeps the button away during a period, and says so kindly when a period is very late', async () => {
    await putCycle({ starts: ['2026-11-28'] });
    await renderHome([]);
    expect(words('cycle-next')).toBe('Period day 3');
    expect(screen.queryByTestId('cycle-started')).toBeNull();
    expect(screen.queryByTestId('cycle-late')).toBeNull();

    await putCycle({ starts: ['2026-10-20'] });
    expect(words('cycle-phase')).toBe('Luteal');
    expect(words('cycle-day')).toBe('Day 42');
    expect(words('cycle-late')).toBe('A late period can happen for lots of reasons, like stress, travel or sleep. If it is very late, check in with your doctor.');
    expect(screen.getByTestId('cycle-started')).toBeTruthy();
  });

  it('asks for a date before there is one', async () => {
    await putCycle({});
    await renderHome([]);
    expect(words('cycle-card')).toContain('Add your last period');
    expect(screen.queryByTestId('cycle-ring')).toBeNull();
    await fireEvent.press(screen.getByTestId('cycle-pick-day'));
    expect(router.push).toHaveBeenCalledWith('/cycle');
    await fireEvent.press(screen.getByTestId('cycle-started'));
    await flush();
    expect(cycleStore.get().starts).toEqual([TODAY]);
    expect(words('cycle-phase')).toBe('Period');
  });

  it('leaves the asking to the daily check-in while that is on, and says the answer back with a tip (Better help 1)', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await renderHome([]);
    expect(screen.queryByTestId('cycle-symptoms')).toBeNull();
    expect(screen.queryByTestId('cycle-signs')).toBeNull();
    for (const id of ['sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-3']) await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
    expect(words('feel-good-ask')).toBe('How does your body feel?');
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 6 of 7');
    // Day 11: nothing about a heavy flow, and no period to start.
    expect(screen.queryByTestId('feel-good-sign-heavy')).toBeNull();
    expect(screen.queryByTestId('feel-good-started')).toBeNull();
    expect(words('feel-good-body-next')).toBe('None of these');
    await fireEvent.press(screen.getByTestId('feel-good-sign-cramps'));
    await fireEvent.press(screen.getByTestId('feel-good-sign-headache'));
    expect(words('feel-good-body-next')).toBe('Next');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('feel-good-body-next'));
    await flush();
    expect(cycleStore.get().symptoms).toEqual([{ date: TODAY, kinds: ['cramps', 'headache'] }]);
    await fireEvent.press(screen.getByTestId('feel-good-craving-none'));
    await flush();
    expect(words('feel-good-answer')).toBe('Easy on yourself today');
    expect(words('cycle-signs-today')).toBe('Today: Cramps, Headache');
    expect(words('cycle-signs')).toContain('Warmth, water and a gentle walk can help.');
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('starts a period from the daily check-in, with the heavy flow question and iron first (Better help 1)', async () => {
    await putCycle({ starts: ['2026-11-04'] });
    await renderHome([]);
    for (const id of ['sleep-4', 'energy-4', 'mood-4', 'calm-4', 'gut-4']) await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
    expect(screen.queryByTestId('feel-good-sign-heavy')).toBeNull();
    await fireEvent.press(screen.getByTestId('feel-good-started'));
    await fireEvent.press(screen.getByTestId('feel-good-sign-heavy'));
    await fireEvent.press(screen.getByTestId('feel-good-body-next'));
    await flush();
    // Kept right away, even before the last question.
    expect(cycleStore.get()).toMatchObject({ starts: [TODAY, '2026-11-04'], symptoms: [{ date: TODAY, kinds: ['heavy'] }] });
    expect(words('cycle-day')).toBe('Day 1');
    await fireEvent.press(screen.getByTestId('feel-good-craving-none'));
    await flush();
    expect(words('feel-good-answer')).toBe('Iron comes first today');
    expect(words('cycle-signs')).toContain('is worth a call to your doctor');
    expectNothingSent();
  });

  it('turns into a get-ready list two days before, one tap from the shopping list (Better help 1)', async () => {
    // Day 27 of 28.
    await putCycle({ starts: ['2026-11-04'] });
    await renderHome([]);
    expect(words('cycle-next')).toBe('Next period in about 2 days');
    expect(words('cycle-ready')).toContain('Nice to have at home');
    expect(words('cycle-ready')).toContain('Pads or tampons');
    // The check-in above says hunger is normal now, so the card doesn't say it again.
    expect(screen.queryByTestId('cycle-what')).toBeNull();
    await fireEvent.press(screen.getByTestId('cycle-ready-add-0'));
    await flush();
    expect(shoppingStore.get().items).toHaveLength(1);
    expect(screen.getByTestId('cycle-ready-add-0').props.accessibilityState).toMatchObject({ disabled: true });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expectNothingSent();
  });

  it('saves how they feel with a tap, shows a food tip, and folds to one line', async () => {
    await checkinOff();
    await putCycle({ starts: ['2026-11-20'] });
    await renderHome([]);
    await fireEvent.press(screen.getByTestId('cycle-symptom-cramps'));
    await flush();
    expect(cycleStore.get().symptoms).toEqual([{ date: TODAY, kinds: ['cramps'] }]);
    expect(words('cycle-symptoms-done')).toBe('Today: Cramps');
    expect(words('cycle-tip')).toContain('Warmth, water and a gentle walk can help.');
    expect(screen.queryByTestId('cycle-symptom-bloating')).toBeNull();

    await fireEvent.press(screen.getByTestId('cycle-symptoms-change'));
    await fireEvent.press(screen.getByTestId('cycle-symptom-bloating'));
    await flush();
    expect(cycleStore.get().symptoms).toEqual([{ date: TODAY, kinds: ['cramps', 'bloating'] }]);
    expect(words('cycle-tip')).toContain('Go easy on salty foods');
    await fireEvent.press(screen.getByTestId('cycle-symptom-good'));
    await flush();
    expect(cycleStore.get().symptoms).toEqual([{ date: TODAY, kinds: [] }]);
    expect(words('cycle-symptoms-done')).toBe('Today: All good');
    expect(words('cycle-tip')).toBe('Love that. Keep fueling well.');
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').symptoms).toEqual([{ date: TODAY, kinds: [] }]);
    expectNothingSent();
  });

  it('opens the mode from the top of the card', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await renderHome([]);
    await fireEvent.press(screen.getByTestId('cycle-open'));
    expect(router.push).toHaveBeenCalledWith('/cycle');
  });
});

describe('The cycle-aware screen (Stage 47)', () => {
  it('starts with a date: one tap turns it on and brings the ring to life', async () => {
    await openScreen();
    expect(words('cycle-title')).toBe('Eat and train with your cycle');
    expect(screen.getByTestId('cycle-set-up')).toBeTruthy();
    expect(screen.queryByTestId('cycle-today')).toBeNull();
    expect(screen.queryByTestId('cycle-turn-off')).toBeNull();
    expect(words('cycle-note')).toBe('Phases are estimates from your dates. They are not for birth control or for planning a pregnancy, and every body is different.');

    await fireEvent.press(screen.getByTestId('cycle-started'));
    await flush();
    expect(cycleStore.get()).toMatchObject({ on: true, starts: [TODAY] });
    expect(words('cycle-turned-on')).toBe('Cycle-aware mode is on. Your ring is on Home.');
    expect(words('cycle-big-phase')).toBe('Period');
    expect(words('cycle-big-saved')).toBe('Saved. A new cycle starts on your ring.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('turns back on with one button when the dates are already there', async () => {
    await putCycle({ on: false, starts: ['2026-11-20'] });
    await openScreen();
    expect(screen.queryByTestId('cycle-today')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await fireEvent.press(screen.getByTestId('cycle-turn-on'));
    await flush();
    expect(cycleStore.get().on).toBe(true);
    expect(words('cycle-turned-on')).toBe('Cycle-aware mode is on. Your ring is on Home.');
    expect(words('cycle-big-phase')).toBe('Follicular');
  });

  it('shows today big: the phase, the next period, what to eat and how to move', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen();
    expect(screen.getByTestId('cycle-big-ring').props.accessibilityLabel).toBe('Cycle day 11, follicular phase');
    expect(words('cycle-big-next')).toBe('Next period in about 18 days');
    expect(words('cycle-food')).toBe('Eat for itProtein and fresh produce: eggs, fish, yogurt, berries and greens.');
    expect(words('cycle-move')).toBe('Move for itStrength often climbs now. A good week to push a lift.');
    expect(text()).toContain('Protein');
    expectNothingSent();
  });

  it('shows the next two weeks of phases, wrapping into the next cycle', async () => {
    await putCycle({ starts: ['2026-11-06'] });
    await openScreen();
    expect(screen.getAllByTestId(/^cycle-ahead-\d{4}-\d{2}-\d{2}$/)).toHaveLength(14);
    expect(screen.getByTestId(`cycle-ahead-${TODAY}`).props.accessibilityLabel).toBe('Monday: luteal');
    expect(screen.getByTestId('cycle-ahead-2026-12-04').props.accessibilityLabel).toBe('Friday: period');
    expect(screen.getByTestId('cycle-ahead-2026-12-13').props.accessibilityLabel).toBe('Sunday: follicular');
  });

  it('shows nothing ahead while a period is late, with a kind word', async () => {
    await putCycle({ starts: ['2026-10-20'] });
    await openScreen();
    expect(words('cycle-ahead-late')).toBe('Once your next period starts, tap it in and the next two weeks show up here.');
    expect(words('cycle-big-late')).toContain('A late period can happen');
  });

  it('taps a start into the calendar, and takes it back', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen();
    expect(screen.getAllByTestId(/^cycle-cal-\d{4}-\d{2}-\d{2}$/)).toHaveLength(42);
    expect(screen.getByTestId('cycle-cal-2026-11-02')).toBeTruthy();
    expect(screen.getByTestId('cycle-cal-2026-12-13')).toBeTruthy();
    expect(screen.getByTestId('cycle-cal-2026-11-20').props.accessibilityLabel).toBe('Nov 20, period started');
    expect(screen.getByTestId('cycle-cal-2026-12-01').props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(screen.getByTestId('cycle-cal-2026-11-27'));
    await flush();
    expect(cycleStore.get().starts).toEqual(['2026-11-27', '2026-11-20']);
    expect(words('cycle-cal-note')).toBe('Saved: your period started Nov 27');
    expect(words('cycle-big-phase')).toBe('Period');

    await fireEvent.press(screen.getByTestId('cycle-cal-2026-11-27'));
    await flush();
    expect(cycleStore.get().starts).toEqual(['2026-11-20']);
    expect(words('cycle-cal-note')).toBe('Took back Nov 27');
    // A day still to come can't be tapped in.
    await fireEvent.press(screen.getByTestId('cycle-cal-2026-12-05'));
    await flush();
    expect(cycleStore.get().starts).toEqual(['2026-11-20']);
    expectNothingSent();
  });

  it('sets the cycle and period lengths, and learns the cycle from the dates', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen();
    expect(words('cycle-length-value')).toBe('28 days');
    await fireEvent.press(screen.getByTestId('cycle-length-more'));
    await flush();
    expect(cycleStore.get().cycleDays).toBe(29);
    expect(words('cycle-big-next')).toBe('Next period in about 19 days');
    await fireEvent.press(screen.getByTestId('cycle-period-fewer'));
    await flush();
    expect(cycleStore.get().periodDays).toBe(4);
    expect(words('cycle-period-value')).toBe('4 days');
    await screen.unmount();

    await putCycle({ starts: ['2026-11-20', '2026-10-20'], cycleDays: 21 });
    await openScreen();
    expect(words('cycle-learned')).toBe('Learned from your dates: about 31 days');
    expect(screen.queryByTestId('cycle-length-more')).toBeNull();
    await screen.unmount();

    await putCycle({ starts: ['2026-11-20'], cycleDays: 21 });
    await openScreen();
    expect(screen.getByTestId('cycle-length-fewer').props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('checks how they feel with every symptom open, the care line, and the pattern over time', async () => {
    await putCycle({
      starts: ['2026-11-20'],
      symptoms: ['2026-11-22', '2026-11-21', '2026-11-20'].map((date) => ({ date, kinds: ['cramps' as const] })),
    });
    await openScreen();
    expect(words('cycle-pattern')).toBe('Cramps came up on 3 days, mostly in your period phase');
    await fireEvent.press(screen.getByTestId('cycle-symptom-tired'));
    await fireEvent.press(screen.getByTestId('cycle-symptom-headache'));
    await flush();
    expect(cycleStore.get().symptoms[0]).toEqual({ date: TODAY, kinds: ['headache', 'tired'] });
    expect(words('cycle-tip')).toContain('Water first');
    expect(words('cycle-care')).toBe('Very heavy bleeding, pain that stops your day, or periods that stop or turn very irregular: check in with your doctor.');
    expect(screen.getByTestId('cycle-symptom-tired').props.accessibilityState).toMatchObject({ checked: true });
    expectNothingSent();
  });

  it('suggests dishes for this phase, cooked along in Chef mode', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen();
    const dishes = screen.getAllByTestId(/^cycle-dish-/);
    expect(dishes.length).toBeGreaterThan(0);
    expect(dishes.length).toBeLessThanOrEqual(3);
    const first = dishes[0].props.testID.replace('cycle-dish-', '');
    await fireEvent.press(screen.getByTestId(`cycle-cook-${first}`));
    expect(chefSessionStore.get()?.recipe.name).toBeTruthy();
    expect(router.push).toHaveBeenCalledWith('/cook');
    expectNothingSent();
  });

  it('lists the last periods with their cycle lengths, and takes one back', async () => {
    await putCycle({ starts: ['2026-11-20', '2026-10-23'] });
    await openScreen();
    expect(words('cycle-history-2026-11-20')).toBe('Nov 20: this cycle');
    expect(words('cycle-history-2026-10-23')).toBe('Oct 23: 28-day cycle');
    expect(screen.getByTestId('cycle-remove-2026-10-23').props.accessibilityLabel).toBe('Take back Oct 23');
    await fireEvent.press(screen.getByTestId('cycle-remove-2026-10-23'));
    await flush();
    expect(cycleStore.get().starts).toEqual(['2026-11-20']);
    expect(screen.queryByTestId('cycle-history-2026-10-23')).toBeNull();
  });

  it('is paused while pregnant or breastfeeding', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen(pregnant);
    expect(words('cycle-paused')).toBe('Cycle-aware mode is paused while you are pregnant or breastfeeding.');
    expect(screen.queryByTestId('cycle-today')).toBeNull();
    expect(screen.queryByTestId('cycle-calendar')).toBeNull();
    expect(screen.queryByTestId('cycle-started')).toBeNull();
    expect(screen.getByTestId('cycle-turn-off')).toBeTruthy();
  });

  it('turns off and keeps the dates', async () => {
    await putCycle({ starts: ['2026-11-20'] });
    await openScreen();
    await fireEvent.press(screen.getByTestId('cycle-turn-off'));
    await flush();
    expect(cycleStore.get()).toMatchObject({ on: false, starts: ['2026-11-20'] });
    expectNothingSent();
  });
});

describe('Cycle-aware mode on the Health tab (Stage 47)', () => {
  async function openHealth(who = profile) {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: [], recentWorkouts: [] },
      status: 'ready',
      loads: 1,
    });
    await cacheProfile(who);
    await render(<HealthScreen />);
    await flush();
  }

  it('invites when off, asks for a date, then shows the day and phase', async () => {
    await openHealth();
    expect(words('health-cycle-line')).toBe('Eat and train with your cycle.');
    await fireEvent.press(screen.getByTestId('health-cycle'));
    expect(router.push).toHaveBeenCalledWith('/cycle');
    await putCycle({});
    expect(words('health-cycle-line')).toBe('Add the day your last period started');
    await putCycle({ starts: ['2026-11-20'] });
    expect(words('health-cycle-line')).toBe('Day 11: Follicular');
  });

  it('stays out of the way while pregnant or breastfeeding', async () => {
    await openHealth(pregnant);
    expect(screen.queryByTestId('health-cycle')).toBeNull();
  });
});
