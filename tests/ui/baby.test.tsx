// Better help 3: pregnancy and a new baby, stage by stage, and "Is it safe to
// eat?". The dates and how her body feels stay on the phone and are never sent or
// tracked. What does change is her plan's own "pregnant or breastfeeding" answer,
// and it says so before she saves.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import type { BabyDay, BabyPlan } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import type { FeelGoodDay, FeelLevel } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import { computeTargets } from '@core/nutrition.ts';
import { RECIPES } from '@core/recipes.ts';
import { riskyDish } from '@core/safeFoods.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { babyStore, clearBaby, loadBaby } from '@/baby/baby.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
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
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';
import { weekDoneStore } from '@/quests/questState.ts';
import { SafeFoodScreen } from '@/screens/baby/SafeFoodScreen.tsx';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, isDisabled, spinWheel } from './helpers.ts';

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
const KEY = 'net-ai/baby/v1/user-1';
const back = (n: number) => addDays(TODAY, -n);
const man = { ...profile, sex: 'male' as const };
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };

/** What they answered and chose is never tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/sleep-|energy-|mood-|craving|sweet|perimenopause|baby|feel_good|calm-|rough/i);
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/pregnan|queasy|headache|trimester|due|safe|sushi|2027/i);
}

const answers = (date: string, level: FeelLevel, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date, sleep: level, energy: level, mood: level, calm: level, gut: level, craving: null, at: `${date}T15:00:00.000Z`, ...over });

async function put(over: Partial<FeelGoodData>) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: ['baby'], asked: true, days: [], ...over }));
}

/** As if she had said so before: read from the phone, the way the app starts. */
async function putBaby(plan: BabyPlan | null, days: BabyDay[] = []) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ plan, days }));
  await act(async () => {
    babyStore.set({ userId: null, plan: null, days: [] });
    await loadBaby();
  });
}

const kept = async () => JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { plan: BabyPlan | null; days: BabyDay[] } | null;
const lookUp = async (food: string) => {
  await fireEvent.changeText(screen.getByTestId('safe-search'), food);
  await flush();
};

const openPage = async (who: typeof profile = profile, meals: MealRecord[] = []) => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'baby' });
  await open(<HelpScreen />, who, meals);
};

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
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
  await clearBaby('user-1', { erase: true });
  await put({});
});

afterEach(() => {
  jest.useRealTimers();
});

/** On November 30, 2026: 9, 22 and 32 weeks. */
const DUE = { first: '2027-07-05', second: '2027-03-30', third: '2027-01-25' };
const expecting = (due: string | null): BabyPlan => ({ kind: 'expecting', due });
const born = (n: number, feeding = true): BabyPlan => ({ kind: 'born', on: back(n), feeding });

describe('Where she is, on the baby page (Better help 3)', () => {
  it('takes a due date on two wheels, says what it does to her plan, and then follows her week', async () => {
    await put({ topics: [] });
    await openPage(profile);
    expect(words('baby-stage')).toContain('Where are you right now?');
    // Before she says, the page has no week and no tips for a stage.
    expect(screen.queryByTestId('baby-title')).toBeNull();
    await press('baby-pregnant');
    expect(isDisabled(screen.getByTestId('baby-save'))).toBe(true);
    // Said before she saves: what changes, and what stays here.
    expect(words('baby-notes')).toContain('Saving also sets your plan to Maintain and to pregnant or breastfeeding');
    expect(words('baby-notes')).toContain('The date stays on this phone.');
    await spinWheel('baby-month', 2);
    await spinWheel('baby-day', 29);
    expect(words('baby-date-line')).toBe('22 weeks pregnant');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('baby-save');
    expect(await kept()).toEqual({ plan: expecting(DUE.second), days: [] });
    expect(words('baby-title')).toBe('22 weeks pregnant');
    expect(words('baby-stage-name')).toBe('Second trimester');
    expect(text()).toContain('Due around');
    expect(screen.getByTestId('baby-weeks').props.accessibilityValue).toEqual({ min: 0, max: 40, now: 22 });
    // Her plan follows, and never says Lose.
    expect(profileStore.get()).toMatchObject({ pregnantOrBreastfeeding: true, goal: 'maintain' });
    expect(feelGoodStore.get().topics).toContain('baby');
    // The date and the stage never go with it.
    expect(JSON.stringify((saveProfile as jest.Mock).mock.calls)).not.toContain('2027');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('works without a date, and says when one cannot be right', async () => {
    await openPage(pregnant);
    await press('baby-pregnant');
    await spinWheel('baby-month', 9);
    await spinWheel('baby-day', 14);
    expect(words('baby-date-line')).toBe('That is not within 40 weeks. Check the month.');
    expect(isDisabled(screen.getByTestId('baby-save'))).toBe(true);
    await press('baby-no-date');
    expect((await kept())?.plan).toEqual(expecting(null));
    expect(words('baby-title')).toBe('You are pregnant');
    expect(screen.queryByTestId('baby-weeks')).toBeNull();
    // Her plan said so already, so nothing was saved again.
    expect(saveProfile).not.toHaveBeenCalled();
  });

  it('makes room for more food at each stage, in her numbers and in words', async () => {
    const plain = computeTargets(pregnant, TODAY).calories;
    await putBaby(expecting(DUE.first));
    await openPage(pregnant);
    expect(words('baby-extra')).toContain('no extra food in the first trimester');
    expect(computeTargets(profileStore.get()!, TODAY).calories).toBe(plain);
    await screen.unmount();
    await putBaby(expecting(DUE.second));
    await openPage(pregnant);
    expect(words('baby-extra')).toContain('About 340 more calories a day');
    expect(computeTargets(profileStore.get()!, TODAY).calories).toBe(plain + 340);
    await screen.unmount();
    await putBaby(expecting(DUE.third));
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await openPage(pregnant);
    // Numbers off: the same thing in words.
    expect(words('baby-extra')).toContain('Your body needs more food at this stage');
    expect(words('baby-extra')).not.toMatch(/\d/);
    expect(computeTargets(profileStore.get()!, TODAY).calories).toBe(plain + 450);
  });

  it('has tips and dishes for the stage, and says when to call', async () => {
    await putBaby(expecting(DUE.first));
    await openPage(pregnant);
    expect(words('help-tips')).toContain('Eat before you get up');
    expect(words('help-doctor')).not.toContain('moves less');
    expect(screen.getAllByTestId(/^foods-dish-/)).toHaveLength(3);
    await screen.unmount();
    await putBaby(expecting(DUE.third));
    await openPage(pregnant);
    expect(words('help-tips')).toContain('Small meals fit better');
    expect(words('help-doctor')).toContain('Your baby moves less than usual. Call right away, also at night.');
    await screen.unmount();
    await putBaby(born(35));
    await openPage(pregnant);
    expect(words('baby-title')).toBe('Your baby is 5 weeks old');
    expect(words('help-tips')).toContain('Drink when the baby drinks');
    expect(words('help-tips')).toContain('One hand is enough');
    expect(words('help-doctor')).toContain('up to a year after the birth');
  });

  it('asks about the baby and breastfeeding, and her plan goes back when she does not', async () => {
    await putBaby(expecting('2026-11-29'));
    await openPage(pregnant);
    // A due date that has passed never means the baby came.
    expect(words('baby-title')).toBe('Any day now');
    expect(screen.queryByTestId('baby-stage-name')).toBeNull();
    await press('baby-here');
    await spinWheel('baby-month', 10);
    await spinWheel('baby-day', 27);
    expect(words('baby-date-line')).toBe('Your baby is brand new');
    expect(isDisabled(screen.getByTestId('baby-save'))).toBe(true);
    await press('baby-feeding-no');
    expect(words('baby-notes')).toContain('it no longer says pregnant or breastfeeding');
    await press('baby-feeding-yes');
    // Breastfeeding, her plan already says it.
    expect(words('baby-notes')).toBe('The date stays on this phone.');
    await press('baby-feeding-no', 'baby-save');
    expect((await kept())?.plan).toEqual({ kind: 'born', on: '2026-11-28', feeding: false });
    expect(profileStore.get()?.pregnantOrBreastfeeding).toBe(false);
    // Neither pregnant nor breastfeeding: the food check has nothing to say.
    expect(screen.queryByTestId('help-safe')).toBeNull();
    expect(text()).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('weeks after the date with no word, counts nothing and takes nothing for granted', async () => {
    await putBaby(expecting('2026-10-20'));
    await openPage(pregnant);
    expect(words('baby-title')).toBe('How are you doing?');
    expect(screen.queryByTestId('baby-weeks')).toBeNull();
    expect(screen.queryByTestId('help-tips')).toBeNull();
    expect(words('help-doctor')).not.toContain('Your baby');
    expect(screen.getByTestId('baby-here')).toBeTruthy();
    expect(screen.getByTestId('baby-ended')).toBeTruthy();
  });

  it('puts the page away when a pregnancy ended: no date, no signs, no plan flag, no cycle counting', async () => {
    await act(async () => cycleStore.set({ ...cycleStore.get(), userId: 'user-1', on: true, starts: ['2026-06-20'] }));
    await putBaby(expecting(DUE.second), [{ date: back(1), signs: ['queasy'] }]);
    await openPage(pregnant);
    // One step in: it isn't offered next to the week.
    expect(screen.queryByTestId('baby-ended')).toBeNull();
    await press('baby-change', 'baby-ended');
    expect(words('baby-stage')).toContain('We will put this page away');
    await press('baby-end-back');
    expect(words('baby-title')).toBe('22 weeks pregnant');
    await press('baby-change', 'baby-ended', 'baby-end-yes');
    expect(await kept()).toEqual({ plan: { kind: 'ended' }, days: [] });
    expect(words('help-title')).toContain('We are thinking of you');
    expect(text()).not.toMatch(/week|trimester|due/i);
    expect(screen.queryByTestId('help-tips')).toBeNull();
    expect(screen.queryByTestId(/^foods-dish-/)).toBeNull();
    expect(profileStore.get()?.pregnantOrBreastfeeding).toBe(false);
    expect(feelGoodStore.get().topics).toEqual([]);
    expect(cycleStore.get().on).toBe(false);
    await press('baby-ended-support');
    expect(router.push).toHaveBeenCalledWith('/support');
    expectNothingSent();
    // And Today says nothing about it.
    await screen.unmount();
    await renderHome([], { ...profile, goal: 'maintain' });
    expect(screen.queryByTestId('baby-card')).toBeNull();
    expect(screen.queryByTestId('feel-good-sign-queasy')).toBeNull();
  });

  it('when her plan could not follow, says so and offers it again', async () => {
    (saveProfile as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await openPage(profile);
    await press('baby-pregnant', 'baby-no-date');
    expect(words('baby-plan')).toContain('Your plan does not match this yet');
    expect(screen.queryByTestId('baby-extra')).toBeNull();
    (saveProfile as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await press('baby-plan-fix');
    expect(words('baby-plan')).toContain('That did not save. Check your connection and try again.');
    await press('baby-plan-fix');
    expect(screen.queryByTestId('baby-plan')).toBeNull();
    expect(profileStore.get()?.pregnantOrBreastfeeding).toBe(true);
  });

  it('is not asked of a man, who still gets the page', async () => {
    await openPage(man);
    expect(screen.queryByTestId('baby-stage')).toBeNull();
    expect(screen.getByTestId('help-tips')).toBeTruthy();
    expect(screen.getByTestId('help-hotline-call')).toBeTruthy();
  });
});

describe('Pregnancy and a new baby on Today (Better help 3)', () => {
  it('shows her week and the food check, both a tap away', async () => {
    await putBaby(expecting(DUE.third));
    await renderHome([], pregnant);
    expect(words('baby-week')).toContain('32 weeks pregnant');
    expect(words('baby-week')).toContain('Third trimester. See what helps now.');
    await press('baby-week');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/help', params: { topic: 'baby' } });
    await press('baby-safe');
    expect(router.push).toHaveBeenCalledWith('/safe-food');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(words('baby-card')).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('asks where she is once she has chosen this help, and only offers the food check when her plan says pregnant', async () => {
    await renderHome([], pregnant);
    expect(words('baby-week')).toContain('Where are you right now?');
    await screen.unmount();
    await put({ topics: [] });
    await renderHome([], pregnant);
    expect(screen.queryByTestId('baby-week')).toBeNull();
    expect(screen.getByTestId('baby-safe')).toBeTruthy();
    await screen.unmount();
    await renderHome();
    expect(screen.queryByTestId('baby-card')).toBeNull();
  });

  it('stops counting when her plan no longer says pregnant, and when the first year is over', async () => {
    await putBaby(expecting(DUE.third));
    await renderHome([], { ...profile, goal: 'maintain' });
    expect(screen.queryByTestId('baby-week')).toBeNull();
    await screen.unmount();
    await putBaby(born(400, false));
    await renderHome();
    expect(screen.queryByTestId('baby-card')).toBeNull();
    await screen.unmount();
    // Past the due date with no word: the food check stays, the week doesn't.
    await putBaby(expecting('2026-10-20'));
    await renderHome([], pregnant);
    expect(screen.queryByTestId('baby-week')).toBeNull();
    expect(screen.getByTestId('baby-safe')).toBeTruthy();
  });

  it('never shows any of it to a man', async () => {
    await put({ topics: ['energy'], on: true });
    await renderHome([], man);
    expect(screen.queryByTestId('baby-card')).toBeNull();
    expect(screen.queryByTestId('feel-good-sign-queasy')).toBeNull();
  });
});

describe('How her body feels, in the daily check-in (Better help 3)', () => {
  it('answers a queasy day with plain food, and a headache with when to call', async () => {
    await putBaby(expecting(DUE.first));
    await renderHome([], pregnant);
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 7');
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4');
    expect(words('feel-good-ask')).toBe('How does your body feel?');
    expect(screen.queryByTestId('feel-good-sign-cramps')).toBeNull();
    expect(screen.queryByTestId('feel-good-sign-oneHand')).toBeNull();
    expect(words('feel-good-body-next')).toBe('None of these');
    await press('feel-good-sign-queasy');
    expect(screen.queryByTestId('baby-call')).toBeNull();
    await press('feel-good-sign-headache');
    expect(words('baby-call')).toContain('This one is worth a call');
    await press('feel-good-body-next', 'feel-good-craving-none');
    expect((await kept())?.days).toEqual([{ date: TODAY, signs: ['queasy', 'headache'] }]);
    expect(words('feel-good-answer')).toBe('Plain and easy today');
    // Said again with her foods, so it isn't lost with the question.
    expect(screen.getByTestId('baby-call')).toBeTruthy();
    expect(text()).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('asks a new mother different things, and answers one free hand', async () => {
    await putBaby(born(35));
    await renderHome([], pregnant);
    await answer('sleep-3', 'energy-3', 'mood-3', 'calm-3', 'gut-4');
    expect(screen.queryByTestId('feel-good-sign-queasy')).toBeNull();
    await press('feel-good-sign-oneHand', 'feel-good-body-next', 'feel-good-craving-none');
    expect(words('feel-good-answer')).toBe('One hand is enough');
    expect(screen.queryByTestId('baby-call')).toBeNull();
  });

  it('asks nothing about a baby without this help or before she has said where she is', async () => {
    await renderHome([], pregnant);
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 6');
    await screen.unmount();
    await put({ topics: [] });
    await putBaby(expecting(DUE.first));
    await renderHome([], pregnant);
    expect(screen.getByTestId('feel-good-step').props.accessibilityLabel).toBe('Question 1 of 6');
  });

  it('only suggests food that is safe while pregnant, and never the same dish twice', async () => {
    await putBaby(expecting(DUE.second), [{ date: TODAY, signs: ['queasy'] }]);
    await put({ days: [answers(TODAY, 3)] });
    for (let n = 0; n < 7; n++) {
      jest.setSystemTime(new Date(`2026-11-${30 - n}T18:00:00Z`));
      await open(<FoodsTodayScreen />, pregnant);
      const dishes = screen.getAllByTestId(/^foods-dish-/).map((d) => String(d.props.testID).replace('foods-dish-', ''));
      expect(new Set(dishes).size).toBe(dishes.length);
      expect(RECIPES.filter((r) => dishes.includes(r.key))).toHaveLength(dishes.length);
      expect(RECIPES.filter((r) => dishes.includes(r.key) && riskyDish(r)).map((r) => r.key)).toEqual([]);
      await screen.unmount();
    }
  });
});

describe('Her dates and signs, on this phone only (Better help 3)', () => {
  it('are kept for each account, and erased with it', async () => {
    await putBaby(expecting(DUE.second), [{ date: TODAY, signs: ['sore'] }]);
    await cacheProfile(pregnant);
    expect(profileStore.get()).toMatchObject({ extraKcal: 340, carefulFood: true });
    // Signing out keeps them for the next time, and the next person starts with nothing.
    await clearBaby('user-1', { erase: false });
    expect(babyStore.get()).toEqual({ userId: null, plan: null, days: [] });
    expect(profileStore.get()?.extraKcal).toBeUndefined();
    expect(await kept()).not.toBeNull();
    await clearBaby('user-1', { erase: true });
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it('read back safely, whatever is there', async () => {
    await AsyncStorage.setItem(KEY, '{"plan":{"kind":"expecting","due":"soon"},"days":[{"date":"x"},{"date":"2026-11-29","signs":["queasy","nope"]}]}');
    await act(async () => {
      babyStore.set({ userId: null, plan: null, days: [] });
      await loadBaby();
    });
    expect(babyStore.get()).toEqual({ userId: 'user-1', plan: null, days: [{ date: '2026-11-29', signs: ['queasy'] }] });
  });
});

describe('The Health tab (Better help 3)', () => {
  it('has her week under the name of the page', async () => {
    await putBaby(expecting(DUE.second));
    await open(<HealthScreen />, pregnant);
    expect(words('health-topic-baby')).toContain('22 weeks pregnant.');
    expectNothingSent();
  });
});

describe('"Is it safe to eat?" (Better help 3)', () => {
  it('opens the answer to a food it knows, with what to have instead and what to do if you already had some', async () => {
    await open(<SafeFoodScreen />, pregnant);
    expect(screen.getByTestId('safe-most')).toBeTruthy();
    await lookUp('sushi');
    expect(words('safe-results')).toContain('What we found');
    expect(words('safe-food-rawFish')).toContain('Not right now');
    expect(words('safe-answer-rawFish')).toContain('Rolls with cooked shrimp or eel');
    expect(words('safe-had-rawFish')).toContain('Most people stay well.');
    // Closed with a tap, it stays closed.
    await press('safe-open-rawFish');
    expect(screen.queryByTestId('safe-answer-rawFish')).toBeNull();
    await press('safe-clear');
    expect(screen.getByTestId('safe-most')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(text()).not.toMatch(BANNED);
    expectNothingSent();
  });

  it('never answers for a food it only half knows, and says when it does not know one', async () => {
    await open(<SafeFoodScreen />, pregnant);
    await lookUp('chicken tikka');
    expect(words('safe-results')).toContain('The closest we have');
    expect(screen.queryByTestId(/^safe-answer-/)).toBeNull();
    await lookUp('samon');
    expect(words('safe-results')).toContain('Did you mean one of these?');
    expect(screen.queryByTestId(/^safe-answer-/)).toBeNull();
    await lookUp('wheatgrass');
    expect(words('safe-unknown')).toContain('We do not have that one yet');
    expect(words('safe-unknown')).toContain('Milk, cheese and juice: pasteurized.');
  });

  it('answers for breastfeeding when the baby is here, and she can switch', async () => {
    await putBaby(born(35));
    await open(<SafeFoodScreen />, pregnant);
    await lookUp('brie');
    expect(words('safe-food-brie')).toContain('Good to have while you breastfeed.');
    expect(screen.queryByTestId('safe-had-brie')).toBeNull();
    await press('safe-who-pregnant');
    expect(words('safe-food-brie')).toContain('Only when the label says "pasteurized".');
  });

  it('can be browsed by kind', async () => {
    await open(<SafeFoodScreen />, pregnant);
    await press('safe-group-drinks');
    const drinks = screen.getByTestId('safe-group-foods');
    expect(allText(drinks).join(' ')).toContain('Coffee');
    await press('safe-group-drinks');
    expect(screen.queryByTestId('safe-group-foods')).toBeNull();
  });
});
