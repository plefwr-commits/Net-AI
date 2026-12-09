// Stage 46: the GLP-1 companion on Home, its own screen, and the Health tab.
// Nothing about it is ever sent, not even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearFeel } from '@/feel/feel.ts';
import { resetGardenState } from '@/garden/garden.ts';
import { clearGlp1, type Glp1Data, glp1Store } from '@/glp1/glp1.ts';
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
import { Glp1Screen } from '@/screens/glp1/Glp1Screen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox, workout } from './fixtures.ts';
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
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[\uE000-\uF8FF\u{F0000}-\u{FFFFD}]/gu, '');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
const TODAY = '2026-11-30';
const WATER_KEY = `net-ai/water/v1/user-1/${TODAY}`;

/** Nothing about the companion is ever tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/glp|shield|tummy|shot|nausea|queasy/i);
}

async function setGlp1(over: Partial<Glp1Data>) {
  await act(async () => glp1Store.set({ userId: 'user-1', on: true, form: 'weekly', shotDay: 1, tummy: [], shieldDays: [], ...over }));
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

async function renderHome(meals: MealRecord[] = [], workouts: WorkoutRecord[] = []) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, workouts }), error: null });
  await cacheProfile(profile);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

function serve(meals: MealRecord[], workouts: WorkoutRecord[] = []) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts },
    status: 'ready',
    loads: 1,
  });
}

async function openScreen(meals: MealRecord[] = [], workouts: WorkoutRecord[] = []) {
  serve(meals, workouts);
  await cacheProfile(profile);
  await render(<Glp1Screen />);
  await flush();
}

/** Three meals with plenty of protein and fiber (the shield's protein, fiber and meals). */
const fullDay = () => [
  meal({ foodName: 'Egg scramble', loggedAt: '2026-11-30T14:00:00.000Z', proteinGPerServing: 40, proteinGAtLog: 40, plants: ['spinach'], fiberGPerServing: 12 }),
  meal({ foodName: 'Lentil bowl', loggedAt: '2026-11-30T17:00:00.000Z', proteinGPerServing: 40, proteinGAtLog: 40, plants: ['lentils'], fiberGPerServing: 12 }),
  meal({ foodName: 'Chicken wrap', loggedAt: '2026-11-30T17:30:00.000Z', proteinGPerServing: 40, proteinGAtLog: 40, plants: ['lettuce'], fiberGPerServing: 12 }),
];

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
});

afterEach(() => {
  jest.useRealTimers();
});

describe('The GLP-1 card on Home (Stage 46)', () => {
  it('only shows once the companion is on and set up', async () => {
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(screen.queryByTestId('glp1-card')).toBeNull();
    await setGlp1({ form: null });
    expect(screen.queryByTestId('glp1-card')).toBeNull();
    await setGlp1({ on: false });
    expect(screen.queryByTestId('glp1-card')).toBeNull();
  });

  it('shows the shield, the four parts, shot day and the tummy check, and leads the feed', async () => {
    await setGlp1({});
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(screen.getByTestId('glp1-card')).toBeTruthy();
    expect(words('glp1-count')).toBe('0 of 4');
    expect(screen.getByTestId('glp1-shield').props.accessibilityLabel).toBe('Shield: 0 of 4 parts done');
    expect(screen.getByTestId('glp1-shot-day')).toBeTruthy();
    expect(words('glp1-line')).toBe('Shot day. Small, protein-first meals tend to sit best.');
    expect(words('glp1-part-protein')).toBe('Protein30/112g');
    expect(words('glp1-part-water')).toBe('Water0/10');
    expect(words('glp1-part-meals')).toBe('3 meals1/3');
    expect(screen.getByTestId('glp1-part-water').props.accessibilityLabel).toBe('Water: not yet. 0 of 10 glasses');
    expect(words('glp1-tummy')).toContain('How is your tummy today?');
    expect(text()).not.toMatch(/\bdose\b/i);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('a day or two after the shot says so, and a daily pill shows no shot chip', async () => {
    await setGlp1({ shotDay: 6 });
    await renderHome([]);
    expect(words('glp1-day-after')).toBe('2 days after your shot');
    expect(words('glp1-line')).toBe('Appetite often dips a day or two after your shot. Little and often still counts.');
    await setGlp1({ form: 'daily', shotDay: null });
    expect(screen.queryByTestId('glp1-day-after')).toBeNull();
    expect(screen.queryByTestId('glp1-shot-day')).toBeNull();
    expect(words('glp1-line')).toBe('Same routine each day. Start with protein when you can.');
  });

  it('adds a glass of water with a tap on the water part', async () => {
    await setGlp1({});
    await renderHome([]);
    await fireEvent.press(screen.getByTestId('glp1-part-water'));
    await flush();
    expect(words('glp1-part-water')).toBe('Water1/10');
    expect(await AsyncStorage.getItem(WATER_KEY)).toBe('1');
    expectNothingSent();
  });

  it('saves a tummy check with a tap, shows a food tip, and folds to one line', async () => {
    await setGlp1({});
    await renderHome([]);
    await fireEvent.press(screen.getByTestId('glp1-tummy-nausea'));
    await flush();
    expect(glp1Store.get().tummy).toEqual([{ date: TODAY, kinds: ['nausea'] }]);
    expect(words('glp1-tummy-done')).toBe('Tummy today: Queasy');
    expect(words('glp1-tummy-tip')).toContain('Try small, plain bites like crackers, toast or rice');
    expect(screen.queryByTestId('glp1-tummy-full_fast')).toBeNull();

    await fireEvent.press(screen.getByTestId('glp1-tummy-change'));
    await fireEvent.press(screen.getByTestId('glp1-tummy-full_fast'));
    await flush();
    expect(glp1Store.get().tummy).toEqual([{ date: TODAY, kinds: ['nausea', 'full_fast'] }]);
    expect(words('glp1-tummy-tip')).toContain('Eat the protein on your plate first');
    await fireEvent.press(screen.getByTestId('glp1-tummy-good'));
    await flush();
    expect(glp1Store.get().tummy).toEqual([{ date: TODAY, kinds: [] }]);
    expect(words('glp1-tummy-done')).toBe('Tummy today: All good');
    expect(words('glp1-tummy-tip')).toBe('Love that. Keep the protein coming.');
    const stored = JSON.parse((await AsyncStorage.getItem('net-ai/glp1/v1/user-1')) ?? '{}');
    expect(stored.tummy).toEqual([{ date: TODAY, kinds: [] }]);
    expectNothingSent();
  });

  it('goes up with a pop when all four parts are done, and records the day once', async () => {
    await AsyncStorage.setItem(WATER_KEY, '9');
    await setGlp1({});
    await renderHome(fullDay());
    expect(words('glp1-count')).toBe('3 of 4');
    expect(screen.queryByTestId('glp1-up')).toBeNull();
    expect(glp1Store.get().shieldDays).toEqual([]);

    await fireEvent.press(screen.getByTestId('glp1-part-water'));
    await flush();
    expect(words('glp1-count')).toBe('Shield up!');
    expect(words('glp1-up')).toBe('Shield up! Protein, water, fiber and meals all done.');
    expect(screen.getByTestId('glp1-shield-up')).toBeTruthy();
    expect(screen.getByTestId('glp1-shield').props.accessibilityLabel).toBe('Shield up: protein, water, fiber and meals all done');
    expect(glp1Store.get().shieldDays).toEqual([TODAY]);
    expectNothingSent();
  });

  it('hides the grams with numbers off, but keeps the glasses and meals', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await setGlp1({});
    await renderHome([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(words('glp1-part-protein')).toBe('Protein');
    expect(words('glp1-part-fiber')).toBe('Fiber');
    expect(words('glp1-part-water')).toBe('Water0/10');
    expect(words('glp1-part-meals')).toBe('3 meals1/3');
  });

  it('opens the companion from the top of the card', async () => {
    await setGlp1({});
    await renderHome([]);
    await fireEvent.press(screen.getByTestId('glp1-open'));
    expect(router.push).toHaveBeenCalledWith('/glp1');
  });
});

describe('The GLP-1 companion screen (Stage 46)', () => {
  it('starts off: pick how you take it, and it turns on with today as shot day', async () => {
    await openScreen();
    expect(words('glp1-title')).toBe('Your GLP-1 companion');
    expect(words('glp1-set-up')).toBe('Pick how you take it to start your shield.');
    expect(screen.queryByTestId('glp1-today')).toBeNull();
    expect(screen.queryByTestId('glp1-turn-off')).toBeNull();
    expect(words('glp1-note-dose')).toBe('Net AI never gives dose, timing or medicine advice. Your prescriber decides that. If side effects are strong or will not let up, call them.');

    await fireEvent.press(screen.getByTestId('glp1-form-weekly'));
    await flush();
    expect(glp1Store.get()).toMatchObject({ on: true, form: 'weekly', shotDay: 1 });
    expect(words('glp1-turned-on')).toBe('Companion on. Your shield is on Home.');
    expect(words('glp1-next-shot')).toBe('Shot day is today');
    expect(screen.getByTestId('glp1-today')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('glp1-shot-3'));
    await flush();
    expect(glp1Store.get().shotDay).toBe(3);
    expect(words('glp1-next-shot')).toBe('Next shot day: Wednesday');
    expect(words('glp1-day-after')).toBe('5 days after your shot');

    await fireEvent.press(screen.getByTestId('glp1-form-daily'));
    await flush();
    expect(glp1Store.get()).toMatchObject({ form: 'daily', shotDay: null });
    expect(screen.queryByTestId('glp1-shot-3')).toBeNull();
    expect(words('glp1-note')).toBe('Same routine each day. Start with protein when you can.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('shows the big shield with why each part matters, and the week of shields', async () => {
    await setGlp1({ shieldDays: ['2026-11-28', '2026-11-26', '2026-11-01'] });
    await openScreen([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    expect(words('glp1-big-count')).toBe('0 of 4');
    expect(screen.getByTestId('glp1-big-shield-meals')).toBeTruthy();
    expect(text()).toContain('Protects your muscle when appetite is low.');
    expect(text()).toContain('Little and often beats one big meal.');
    expect(screen.getAllByTestId(/^glp1-week-\d{4}-\d{2}-\d{2}$/)).toHaveLength(7);
    expect(screen.getByTestId('glp1-week-2026-11-28').props.accessibilityLabel).toBe('Saturday: shield up');
    expect(screen.getByTestId('glp1-week-2026-11-29').props.accessibilityLabel).toBe('Sunday: not yet');
    expect(words('glp1-week-count')).toBe('2 shields up this week');

    await fireEvent.press(screen.getByTestId('glp1-add-water'));
    await flush();
    expect(words('glp1-part-water')).toBe('Water1/10');
  });

  it('goes up on the screen too, with the big shield, and counts today in the week', async () => {
    await AsyncStorage.setItem(WATER_KEY, '10');
    await setGlp1({});
    await openScreen(fullDay());
    expect(words('glp1-big-count')).toBe('Shield up!');
    expect(words('glp1-big-up')).toBe('Shield up! Protein, water, fiber and meals all done.');
    expect(screen.getByTestId('glp1-big-shield-protein-done')).toBeTruthy();
    expect(screen.getByTestId(`glp1-week-${TODAY}`).props.accessibilityLabel).toBe('Monday: shield up');
    expect(words('glp1-week-count')).toBe('1 shield up this week');
    expect(screen.queryByTestId('glp1-add-water')).toBeNull();
    expect(glp1Store.get().shieldDays).toEqual([TODAY]);
  });

  it('checks the tummy with tips, the care line, and sums the week', async () => {
    await setGlp1({ tummy: [{ date: '2026-11-28', kinds: ['nausea'] }, { date: '2026-11-27', kinds: [] }] });
    await openScreen();
    expect(screen.queryByTestId('glp1-tummy-care')).toBeNull();
    await fireEvent.press(screen.getByTestId('glp1-tummy-constipation'));
    await flush();
    expect(words('glp1-tummy-tip')).toContain('Water and fiber work as a team');
    expect(words('glp1-tummy-care')).toBe('Strong belly pain that will not go away, vomiting, or not keeping fluids down: call your doctor or get care now.');
    expect(screen.getByTestId('glp1-tummy-constipation').props.accessibilityState).toMatchObject({ checked: true });
    expect(words('glp1-tummy-week')).toBe('1 of 3 checks this week were all good');
    expect(words('glp1-tummy-most')).toBe('Came up most: queasy, 1 day');
    expectNothingSent();
  });

  it('suggests small plates with big protein for now, cooked along in Chef mode', async () => {
    await setGlp1({});
    await openScreen();
    const plates = screen.getAllByTestId(/^glp1-plate-/);
    expect(plates.length).toBeGreaterThan(0);
    expect(plates.length).toBeLessThanOrEqual(3);
    const first = plates[0].props.testID.replace('glp1-plate-', '');
    await fireEvent.press(screen.getByTestId(`glp1-cook-${first}`));
    expect(chefSessionStore.get()?.recipe.name).toBeTruthy();
    expect(router.push).toHaveBeenCalledWith('/cook');
    expectNothingSent();
  });

  it('counts strength sessions this week, toward two', async () => {
    await setGlp1({});
    await openScreen([], [workout({ activity: 'run' })]);
    expect(words('glp1-strength-count')).toBe('0 of 2 this week');
    await fireEvent.press(screen.getByTestId('glp1-log-strength'));
    expect(router.push).toHaveBeenCalledWith('/workout');
    await screen.unmount();

    await openScreen([], [workout({ activity: 'strength' }), workout({ activity: 'strength', date: '2026-11-23', loggedAt: '2026-11-23T16:00:00.000Z' })]);
    expect(words('glp1-strength-count')).toBe('1 of 2 this week');
    await screen.unmount();

    await openScreen([], [workout({ activity: 'strength' }), workout({ activity: 'strength' })]);
    expect(words('glp1-strength-count')).toBe('Strength done for the week. Strong work!');
    expect(screen.queryByTestId('glp1-log-strength')).toBeNull();
  });

  it('turns off and goes back', async () => {
    await setGlp1({});
    await openScreen();
    await fireEvent.press(screen.getByTestId('glp1-turn-off'));
    await flush();
    expect(glp1Store.get().on).toBe(false);
    expect(glp1Store.get().form).toBe('weekly');
    expectNothingSent();
  });
});

describe('The GLP-1 companion on the Health tab (Stage 46)', () => {
  it('invites when off, shows the shield count when on, and opens the companion', async () => {
    serve([meal({ loggedAt: '2026-11-30T15:00:00.000Z' })]);
    await cacheProfile(profile);
    await render(<HealthScreen />);
    await flush();
    expect(words('health-glp1-line')).toBe('On a GLP-1 medicine? Protein first, made easy.');
    await fireEvent.press(screen.getByTestId('health-glp1'));
    expect(router.push).toHaveBeenCalledWith('/glp1');
    await setGlp1({});
    expect(words('health-glp1-line')).toBe('Shield: 0 of 4 today');
  });
});
