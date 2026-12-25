// Women part 1: the feel-good check-in on Today, Foods for today, iron and
// calcium and fiber, the pages of help, and Settings. What they answer and what
// they choose is never sent, not even as an analytics event. Men see the app
// they had unless they turn it on.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { flowerOf } from '@core/dayFlower.ts';
import { type FeelGoodDay, type FeelLevel, HELP_TOPICS } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { addStart, clearCycle, cycleStore, setCycle } from '@/cycle/cycle.ts';
import { clearFeel, feelStore } from '@/feel/feel.ts';
import { copy } from '@/copy/en-US.ts';
import { playSound } from '@/lib/sounds.ts';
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
import * as plusModule from '@/plus/plus.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { NutrientsScreen } from '@/screens/feelGood/NutrientsScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { FeelGoodSettingsScreen } from '@/screens/settings/FeelGoodSettingsScreen.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { shoppingStore } from '@/cook/shoppingList.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/lib/sounds.ts', () => ({ ...jest.requireActual('@/lib/sounds.ts'), playSound: jest.fn() }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const text = () => allText(screen.toJSON()).join(' | ');
// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[-\u{F0000}-\u{FFFFD}]/gu, '');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|cure|treats)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
const TODAY = '2026-11-30';
const KEY = 'net-ai/feel-good/v1/user-1';
const man = { ...profile, sex: 'male' as const };
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };

/** What they answered and chose is never tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/sleep-|energy-|mood-|craving|sweet|perimenopause|baby|feel_good|calm-|rough/i);
}

const answers = (date: string, level: FeelLevel, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date, sleep: level, energy: level, mood: level, calm: level, gut: level, craving: null, at: `${date}T15:00:00.000Z`, ...over });

async function put(over: Partial<FeelGoodData>) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: false, days: [], ...over }));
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
});

afterEach(() => {
  jest.useRealTimers();
});

/** Lets real time pass a little at a time, since each step sets the next one going. */
async function later(ms: number) {
  for (let i = 0; i < ms / 60; i++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });
}

describe('The flower of the day', () => {
  const flower = copy.feelGood.flowerToday(copy.feelGood.flowers[flowerOf('2026-11-30')]);

  it('says what the answers do on the first question only, then names the flower', async () => {
    await renderHome();
    expect(words('feel-good-hint')).toBe('Your answers open the flower of the day.');
    await answer('sleep-4');
    expect(screen.queryByTestId('feel-good-hint')).toBeNull();
    await answer('energy-4', 'mood-4', 'calm-4', 'gut-4', 'craving-none');
    expect(words('feel-good-flower')).toBe(flower);
    // With Reduce Motion it's simply open.
    expect(screen.queryByTestId('petal-burst')).toBeNull();
  });

  it('bounces the tapped face, takes only that tap, and lets petals go at the end', async () => {
    await setReduceMotion(false);
    await open(<FoodsTodayScreen />);
    await fireEvent.press(screen.getByTestId('feel-good-sleep-4'));
    await fireEvent.press(screen.getByTestId('feel-good-sleep-1'));
    expect(words('feel-good-ask')).toBe('How did you sleep?');
    expect(screen.getByTestId('feel-good-sleep-4').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    for (const id of ['energy-4', 'mood-4', 'calm-4', 'gut-4']) {
      await later(360);
      await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
    }
    await later(360);
    await answer('craving-none');
    expect(feelGoodStore.get().days.at(-1)).toMatchObject({ sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4 });
    expect(screen.getByTestId('petal-burst')).toBeTruthy();
    expect(playSound).toHaveBeenCalledWith('quest');
    // Coming back later, the flower is just open.
    await screen.unmount();
    await open(<FoodsTodayScreen />);
    expect(words('foods-day-flower')).toBe(flower);
    expect(screen.queryByTestId('petal-burst')).toBeNull();
  });

  it('opens quietly on a hard day', async () => {
    jest.mocked(playSound).mockClear();
    await setReduceMotion(false);
    await open(<FoodsTodayScreen />);
    for (const id of ['sleep-3', 'energy-3', 'mood-1', 'calm-1', 'gut-3']) {
      await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
      await later(360);
    }
    await answer('craving-none');
    expect(words('foods-day-flower')).toBe(flower);
    expect(screen.queryByTestId('petal-burst')).toBeNull();
    expect(playSound).not.toHaveBeenCalled();
  });
});

describe('The feel-good check-in on Today (Women part 1)', () => {
  it('asks one thing at a time, then answers with food for it', async () => {
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(words('feel-good-ask')).toBe('How did you sleep?');
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 6');
    expect(screen.getByTestId('feel-good-sleep-1').props.accessibilityLabel).toBe('Sleep: Rough');
    // It asks instead of the old check, never as well as it.
    expect(screen.queryByTestId('feel-ask')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await answer('sleep-4');
    expect(words('feel-good-ask')).toBe('How is your energy?');
    // A slip is one tap to undo, and the answer is still marked.
    await answer('back');
    expect(screen.getByTestId('feel-good-sleep-4').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    await answer('sleep-3', 'energy-1', 'mood-3', 'calm-3', 'gut-4');
    expect(words('feel-good-ask')).toBe('Craving anything?');
    // Nothing is kept until the last answer.
    expect(feelGoodStore.get().days).toEqual([]);
    await answer('craving-sweet');
    expect(feelGoodStore.get().days).toEqual([expect.objectContaining({ date: TODAY, sleep: 3, energy: 1, mood: 3, calm: 3, gut: 4, craving: 'sweet' })]);
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').days).toHaveLength(1);
    // The lab learns from the same taps.
    expect(feelStore.get().checks).toEqual([expect.objectContaining({ date: TODAY, slot: 'afternoon', energy: 1, mood: 3, gut: 4 })]);
    expect(words('feel-good-answer')).toBe("Let's fill you up");
    expect(screen.getAllByTestId(/^feel-good-dish-/)).toHaveLength(3);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('feel-good-open'));
    expect(router.push).toHaveBeenCalledWith('/foods-today');
    expectNothingSent();
  });

  it('keeps the answers after the app closes, and they can change', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ on: null, topics: [], days: [answers(TODAY, 4)] }));
    await renderHome();
    expect(words('feel-good-answer')).toBe('You feel good today');
    await answer('change', 'sleep-1', 'energy-4', 'mood-4', 'calm-4', 'gut-4', 'craving-none');
    expect(words('feel-good-answer')).toBe('Rough night, easy day');
    expect(feelGoodStore.get().days).toHaveLength(1);
  });

  it("never shows for men unless they turn it on, and their Today is the one they had", async () => {
    await renderHome([meal()], man);
    expect(screen.queryByTestId('feel-good-card')).toBeNull();
    expect(screen.getByTestId('feel-ask')).toBeTruthy();
    await put({ on: true });
    expect(screen.getByTestId('feel-good-card')).toBeTruthy();
    expect(screen.queryByTestId('feel-ask')).toBeNull();
  });

  it('goes away for anyone who turns it off', async () => {
    await put({ on: false });
    await renderHome([meal()]);
    expect(screen.queryByTestId('feel-good-card')).toBeNull();
    expect(screen.getByTestId('feel-ask')).toBeTruthy();
  });
});

describe('Foods for today (Women part 1)', () => {
  it('asks first, then shows dishes with why each is here', async () => {
    await open(<FoodsTodayScreen />);
    expect(screen.getByTestId('foods-ask')).toBeTruthy();
    // There is food to look at either way.
    expect(screen.getAllByTestId(/^foods-dish-/).length).toBeGreaterThanOrEqual(3);
    await answer('sleep-3', 'energy-1', 'mood-3', 'calm-3', 'gut-3', 'craving-salty');
    expect(words('foods-answer')).toContain("Let's fill you up");
    expect(text()).toContain('For a day you feel low.');
    expect(text()).toContain('For your salty craving.');
    expect(words('foods-snack')).toContain('For your salty craving.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('foods-coach'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/coach', params: { ask: 'energy' } });
    expectNothingSent();
  });

  it('offers someone to talk to after four heavy days, and says nothing about it to anyone', async () => {
    await put({ days: ['2026-11-30', '2026-11-29', '2026-11-28'].map((d) => answers(d, 2)) });
    await open(<FoodsTodayScreen />);
    expect(screen.queryByTestId('foods-rough')).toBeNull();
    await put({ days: ['2026-11-30', '2026-11-29', '2026-11-28', '2026-11-26'].map((d) => answers(d, 2)) });
    await fireEvent.press(screen.getByTestId('foods-support'));
    expect(router.push).toHaveBeenCalledWith('/support');
    expectNothingSent();
  });

  it('keeps raw, smoked and cold deli food away from anyone expecting, by profile or by what they chose', async () => {
    expect(coachPrefs(pregnant, []).expecting).toBe(true);
    expect(coachPrefs(profile, []).expecting).toBeUndefined();
    await put({ topics: ['baby'] });
    expect(coachPrefs(profile, []).expecting).toBe(true);
    for (const hour of ['14', '18', '23']) {
      jest.setSystemTime(new Date(`2026-11-30T${hour}:00:00Z`));
      await open(<FoodsTodayScreen />);
      expect(screen.queryByTestId(/^foods-dish-(smoked-salmon-bagel|turkey-hummus-wrap|turkey-roll-ups|shrimp-ceviche-tostadas)$/)).toBeNull();
      await screen.unmount();
    }
  });
});

describe('Iron, calcium and fiber (Women part 1)', () => {
  it('counts days, names the foods, and puts an idea on the shopping list', async () => {
    await open(<NutrientsScreen />, profile, [
      meal({ foodName: 'Lentil soup', loggedAt: '2026-11-30T15:00:00.000Z' }),
      meal({ foodName: 'Beef tacos with cheese', loggedAt: '2026-11-28T18:00:00.000Z' }),
    ]);
    expect(words('nutrient-iron-today')).toBe('Got it today');
    expect(words('nutrient-calcium-today')).toBe('Not yet today');
    expect(words('nutrient-iron-week')).toContain('2 of 7 days');
    expect(words('nutrient-iron')).toContain('18\u00a0mg');
    expect(words('nutrient-calcium')).toContain('1,000\u00a0mg');
    expect(text()).toContain('Please ask your doctor before you take iron pills.');
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('nutrient-iron-add-0'));
    await flush();
    expect(shoppingStore.get().items).toHaveLength(1);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
  });

  it('keeps today free and the week in Plus, once Plus can be bought', async () => {
    const spy = jest.spyOn(plusModule, 'usePlus').mockReturnValue({ active: false, offered: true } as ReturnType<typeof plusModule.usePlus>);
    await open(<NutrientsScreen />, profile, [meal({ foodName: 'Lentil soup', loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(words('nutrient-iron-today')).toBe('Got it today');
    expect(screen.queryByTestId('nutrient-iron-week')).toBeNull();
    await fireEvent.press(screen.getByTestId('nutrients-plus-open'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: { from: 'nutrients' } });
    spy.mockRestore();
  });

  it('gives the amounts for pregnancy and breastfeeding', async () => {
    await open(<NutrientsScreen />, pregnant);
    expect(words('nutrient-iron')).toContain('27\u00a0mg while pregnant and 9\u00a0mg while breastfeeding');
  });
});

describe('Extra help (Women part 1)', () => {
  it('each page has tips, dishes and when to call a doctor', async () => {
    for (const topic of HELP_TOPICS.filter((t) => t !== 'cycle')) {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ topic });
      await open(<HelpScreen />);
      expect(screen.getByTestId('help-tips')).toBeTruthy();
      expect(screen.getByTestId('help-doctor')).toBeTruthy();
      expect(screen.getAllByTestId(/^foods-dish-/).length).toBeGreaterThan(0);
      expect(countPrimaryButtons(screen.toJSON())).toBe(0);
      expect(text()).not.toMatch(BANNED);
      expect(text()).toContain('Net AI gives estimates and ideas, not medical advice.');
      await screen.unmount();
    }
    expectNothingSent();
  });

  it('the new baby page has the mothers\' line, the danger signs and 988', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockImplementation(async () => {});
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'baby' });
    await open(<HelpScreen />);
    expect(words('help-doctor')).toContain('up to a year after the birth');
    expect(words('help-doctor')).toContain('Call or text 988 right away');
    await fireEvent.press(screen.getByTestId('help-hotline-call'));
    expect(openURL).toHaveBeenCalledWith('tel:18338526262');
    // Better help 3: where she is sits on the page itself, instead of a link to the plan.
    expect(screen.getByTestId('baby-stage')).toBeTruthy();
    expect(screen.queryByTestId('help-plan-open')).toBeNull();
  });

  it('is chosen in Settings, and choosing the cycle turns cycle mode on', async () => {
    await open(<FeelGoodSettingsScreen />);
    await fireEvent.press(screen.getByTestId('help-topic-perimenopause'));
    await flush();
    await fireEvent.press(screen.getByTestId('help-topic-cycle'));
    await flush();
    expect(feelGoodStore.get().topics).toEqual(['cycle', 'perimenopause']);
    expect(cycleStore.get().on).toBe(true);
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').topics).toEqual(['cycle', 'perimenopause']);
    await fireEvent.press(screen.getByTestId('feel-good-toggle'));
    await flush();
    expect(feelGoodStore.get().on).toBe(false);
    expect(words('feel-good-private')).toBe('Your answers and choices stay on this phone.');
    expectNothingSent();
  });

  it('waits on the Health tab for women, and not for men', async () => {
    await put({ topics: ['perimenopause'] });
    await open(<HealthScreen />);
    await fireEvent.press(screen.getByTestId('health-topic-perimenopause'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/help', params: { topic: 'perimenopause' } });
    await screen.unmount();
    await open(<HealthScreen />, man);
    expect(screen.queryByTestId('health-feel-good')).toBeNull();
  });

  it('names the cycle first on the Health tab for a woman who chose nothing, and says what else there is (Women part 6)', async () => {
    await open(<HealthScreen />);
    const rows = screen.getAllByTestId(/^health-(why|cycle|for-you|nutrients|choose|glp1|lab|report)$/).map((r) => r.props.testID);
    // Testing what helps lives in "Why do I feel like this?", so there is no second way in to a lab.
    expect(rows).toEqual(['health-why', 'health-cycle', 'health-for-you', 'health-nutrients', 'health-choose', 'health-glp1', 'health-report']);
    expect(words('health-choose')).toContain('perimenopause');
    await fireEvent.press(screen.getByTestId('health-choose'));
    expect(router.push).toHaveBeenCalledWith('/settings/feel-good');
    await screen.unmount();
    // Someone who chose other help still has the cycle, with the rest of the ways in.
    await put({ topics: ['energy'] });
    await open(<HealthScreen />);
    const after = screen.getAllByTestId(/^health-(cycle|topic-energy|choose|glp1)$/).map((r) => r.props.testID);
    expect(after).toEqual(['health-topic-energy', 'health-choose', 'health-glp1', 'health-cycle']);
    await screen.unmount();
    // Pregnant or breastfeeding, the baby page takes its place.
    await put({});
    await open(<HealthScreen />, pregnant);
    expect(screen.getByTestId('health-topic-baby')).toBeTruthy();
    expect(screen.queryByTestId('health-cycle')).toBeNull();
    expect(words('health-choose')).not.toContain('perimenopause');
    await screen.unmount();
    // A man's Health tab is the one he had.
    await open(<HealthScreen />, man);
    expect(screen.queryByTestId('health-choose')).toBeNull();
    expect(screen.getAllByTestId(/^health-(cycle|glp1)$/).map((r) => r.props.testID)).toEqual(['health-glp1', 'health-cycle']);
  });

  it('is offered once on Today to a woman who chose nothing, and a tap opens the page (Women part 6)', async () => {
    await renderHome();
    expect(screen.getAllByTestId(/^help-ask-(cycle|baby|perimenopause|energy|calm)$/)).toHaveLength(HELP_TOPICS.length);
    expect(words('help-ask-card')).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('help-ask-perimenopause'));
    await flush();
    expect(feelGoodStore.get()).toMatchObject({ topics: ['perimenopause'], asked: true });
    expect(router.push).toHaveBeenCalledWith({ pathname: '/help', params: { topic: 'perimenopause' } });
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
    expectNothingSent();
  });

  it('never asks again after "Not now", even when the app reopens (Women part 6)', async () => {
    await renderHome();
    await fireEvent.press(screen.getByTestId('help-ask-later'));
    await flush();
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}')).toMatchObject({ topics: [], asked: true });
    await screen.unmount();
    await clearFeelGood('user-1', { erase: false });
    await renderHome();
    expect(screen.getByTestId('feel-good-card')).toBeTruthy();
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
    expectNothingSent();
  });

  it('is not offered to men, to someone who already follows their cycle, or to anyone who turned the check-in off (Women part 6)', async () => {
    await renderHome([], man);
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
    await screen.unmount();
    await put({ on: false });
    await renderHome();
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
    await screen.unmount();
    await put({});
    await setCycle({ on: true });
    await renderHome();
    expect(screen.queryByTestId('help-ask-card')).toBeNull();
  });

  it('can be kept on the Health tab from its page (Women part 6)', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'calm' });
    await open(<HelpScreen />);
    expect(screen.queryByTestId('help-change')).toBeNull();
    await fireEvent.press(screen.getByTestId('help-keep'));
    await flush();
    expect(feelGoodStore.get().topics).toEqual(['calm']);
    expect(words('help-kept')).toBe('It is on your Health tab now.');
    expect(screen.queryByTestId('help-keep')).toBeNull();
    await fireEvent.press(screen.getByTestId('help-change'));
    expect(router.push).toHaveBeenCalledWith('/settings/feel-good');
    await screen.unmount();
    // A man's Health tab doesn't show help while his check-in is off, so nothing says it would.
    await put({});
    await open(<HelpScreen />, man);
    expect(screen.queryByTestId('help-keep')).toBeNull();
  });

  it('shows the cycle as chosen in Settings while it is on, and taking it back keeps the dates (Women part 6)', async () => {
    await addStart('2026-11-20');
    await open(<FeelGoodSettingsScreen />);
    expect(screen.getByTestId('help-topic-cycle').props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByTestId('help-topic-cycle'));
    await flush();
    expect(cycleStore.get()).toMatchObject({ on: false, starts: ['2026-11-20'] });
    await fireEvent.press(screen.getByTestId('help-topic-cycle'));
    await flush();
    expect(cycleStore.get()).toMatchObject({ on: true, starts: ['2026-11-20'] });
    await screen.unmount();
    // Paused while pregnant, it isn't offered, so choosing something else doesn't touch it.
    await open(<FeelGoodSettingsScreen />, pregnant);
    expect(screen.queryByTestId('help-topic-cycle')).toBeNull();
    await fireEvent.press(screen.getByTestId('help-topic-baby'));
    await flush();
    expect(cycleStore.get().on).toBe(true);
    expect(feelGoodStore.get().topics).toEqual(['cycle', 'baby']);
    expectNothingSent();
  });

  it('is forgotten when the account is deleted', async () => {
    await put({ topics: ['calm'], days: [answers(TODAY, 2)] });
    await AsyncStorage.setItem(KEY, '{}');
    await clearFeelGood('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
    expect(feelGoodStore.get()).toEqual({ userId: null, on: null, topics: [], asked: false, days: [] });
  });
});
