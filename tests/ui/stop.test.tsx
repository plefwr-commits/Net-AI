import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { proteinPath } from '@core/coachMoves.ts';
import { baseReroll } from '@core/coachNudges.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { RECIPES } from '@core/recipes.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { clearCoach, coachStore } from '@/coach/coachChat.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearPlan, planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setLearning } from '@/learn/taste.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { StopScreen } from '@/screens/coach/StopScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn(async () => ({ data: { status: 'fallback' }, error: null }));
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const TODAY = '2026-12-07';
const sam: Profile = { ...profile, displayName: 'Sam' };
const text = () => allText(screen.toJSON()).join(' | ');
const label = (testID: string) => allText(screen.getByTestId(testID)).filter((t) => /[\p{L}\p{N}]/u.test(t)).join(' ');
const BANNED = /\b(left|remaining|budgets?|goals?|skipp?ed|ate less|eating less)\b/i;
const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
let outbox: Outbox;
const loggedMeals = () => outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function press(testID: string) {
  await fireEvent.press(screen.getByTestId(testID));
  await settle();
}

/** Breakfast this morning: 60g of protein (plus any extra meals). */
function seed(extra: ReturnType<typeof meal>[] = []) {
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-07T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [
        meal({ foodName: 'Greek yogurt', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T15:00:00.000Z' }),
        meal({ foodName: 'Chicken wrap', proteinGPerServing: 30, proteinGAtLog: 30, loggedAt: '2026-12-07T16:00:00.000Z' }),
        ...extra,
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

/** The path the screen should show: noon, breakfast logged at 9am and 10am, 60g of 112g. */
function expectedPath(reroll = baseReroll(TODAY)) {
  return proteinPath({
    appMinutes: 12 * 60,
    mealMinutes: [9 * 60, 10 * 60],
    proteinG: 60,
    targetG: 112,
    prefs: { diet: sam.diet, avoid: sam.avoid, focus: sam.focus, practices: sam.practices, likes: [] },
    reroll,
  });
}
const recipeOf = (key: string) => RECIPES.find((r) => r.key === key)!;

async function open(slot: string | null = 'lunch', from = 'nudge') {
  params.useLocalSearchParams.mockReturnValue(slot ? { slot, from } : { from });
  await cacheProfile(sam);
  await render(<StopScreen />);
  await settle();
}

beforeEach(async () => {
  jest.clearAllMocks();
  // Monday 2026-12-07, noon in Chicago: lunch time.
  jest.useFakeTimers({
    now: new Date('2026-12-07T18:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'],
  });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  await clearCoach(null, { erase: false });
  await clearPlan(null, { erase: false });
  await setLearning(false);
  chefSessionStore.set(null);
  seed();
});

afterEach(() => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  params.useLocalSearchParams.mockReturnValue({});
});

describe('the next stop (Stage 35)', () => {
  it("opens on the nudge's meal: the coach's dish, its protein, where it gets today, and the day as a route", async () => {
    await open();
    const path = expectedPath();
    const lunch = path.stops.find((s) => s.slot === 'lunch')!;
    const dish = recipeOf(lunch.recipeKey);
    expect(track).toHaveBeenCalledWith('coach_stop_opened', { slot: 'lunch', from: 'nudge' });
    expect(label('stop-title')).toBe('Lunch is up');
    expect(label('stop-dish')).toBe(dish.name);
    expect(label('stop-protein')).toBe(`+${lunch.proteinG}g protein`);
    expect(label('stop-gets-you')).toBe(60 + lunch.proteinG >= 112 ? copy.voice.hitsTarget(60 + lunch.proteinG, 112) : copy.voice.getsYouTo(60 + lunch.proteinG, 112));
    // The route: breakfast logged, lunch now, the rest of the path, and where it lands.
    expect(label('stop-node-0')).toContain('Breakfast');
    expect(label('stop-node-0')).toContain('Logged');
    expect(label('stop-node-0')).toContain('Greek yogurt, Chicken wrap');
    expect(label('stop-node-1')).toContain('Now');
    expect(label('stop-node-1')).toContain(dish.name);
    expect(label('stop-lands')).toBe(copy.stop.lands(path.landsAtG, 112));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('"Log it" logs the dish and heads back, where Home celebrates it', async () => {
    await open();
    const lunch = expectedPath().stops.find((s) => s.slot === 'lunch')!;
    const dish = recipeOf(lunch.recipeKey);
    await press('stop-log');
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: dish.name, proteinGPerServing: dish.proteinG, caloriesPerServing: dish.calories, servings: 1, isEstimate: true })]);
    expect(track).toHaveBeenCalledWith('coach_stop_logged', { slot: 'lunch', planned: false });
    expect(router.back).toHaveBeenCalled();
  });

  it('"Cook it" starts Chef mode with the dish', async () => {
    await open();
    const lunch = expectedPath().stops.find((s) => s.slot === 'lunch')!;
    await press('stop-cook');
    expect(router.push).toHaveBeenCalledWith('/cook');
    expect(chefSessionStore.get()?.recipe.name).toBe(recipeOf(lunch.recipeKey).name);
  });

  it('"Swap dish" deals another, and the coach (and its nudges) follow', async () => {
    await open();
    const before = label('stop-dish');
    const reroll = coachStore.get().pathReroll;
    expect(reroll).toBe(baseReroll(TODAY));
    await press('stop-swap');
    expect(coachStore.get().pathReroll).toBe(reroll + 1);
    const lunch = expectedPath(reroll + 1).stops.find((s) => s.slot === 'lunch')!;
    expect(label('stop-dish')).toBe(recipeOf(lunch.recipeKey).name);
    expect(label('stop-dish')).not.toBe(before);
  });

  it('moves on to the next stop when the one asked for is covered', async () => {
    await open('breakfast');
    expect(label('stop-title')).toBe('Lunch is up');
  });

  it('shows a dish from Plan your week in its place, with no swap, and ticks it off when logged', async () => {
    planStore.set({
      userId: 'user-1',
      dishes: [{ id: 'plan-1', date: TODAY, slot: 'lunch', cooked: false, recipe: { name: 'Leftover chili', proteinG: 34, calories: 480, minutes: 10, ingredients: ['chili'], steps: ['Warm it up.'] } }],
    });
    await open();
    expect(label('stop-dish')).toBe('Leftover chili');
    expect(screen.getByTestId('stop-planned')).toBeTruthy();
    expect(screen.queryByTestId('stop-swap')).toBeNull();
    expect(label('stop-protein')).toBe('+34g protein');
    expect(screen.getByTestId('stop-node-planned-1')).toBeTruthy();
    expect(screen.queryByTestId('stop-node-planned-2')).toBeNull();
    await press('stop-log');
    expect(loggedMeals()).toEqual([expect.objectContaining({ foodName: 'Leftover chili', proteinGPerServing: 34 })]);
    expect(planStore.get().dishes[0].cooked).toBe(true);
    expect(track).toHaveBeenCalledWith('coach_stop_logged', { slot: 'lunch', planned: true });
  });

  it('celebrates instead once the target is hit', async () => {
    seed([meal({ foodName: 'Steak', proteinGPerServing: 60, proteinGAtLog: 60, loggedAt: '2026-12-07T17:30:00.000Z' })]);
    await open();
    expect(screen.getByTestId('stop-hit')).toBeTruthy();
    expect(text()).toContain('Protein target hit!');
    expect(text()).toContain(copy.stop.hitLine(120, 112));
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('stop-home');
    expect(router.back).toHaveBeenCalled();
  });

  it('"Ate something else? Just say it" opens Talk to log', async () => {
    await open(null, 'coach');
    expect(track).toHaveBeenCalledWith('coach_stop_opened', { slot: 'next', from: 'coach' });
    await press('stop-say');
    expect(router.push).toHaveBeenCalledWith('/say');
  });

  it('sends a tap with no account on the phone (signed out since) back to the start', async () => {
    const routerMock = jest.requireMock('expo-router') as { Redirect: unknown };
    const original = routerMock.Redirect;
    const redirect = jest.fn(() => null);
    routerMock.Redirect = redirect;
    try {
      params.useLocalSearchParams.mockReturnValue({ slot: 'lunch', from: 'nudge' });
      profileStore.set(null);
      bootStore.set({ ready: false, hasProfile: false });
      await render(<StopScreen />);
      await settle();
      expect(redirect).not.toHaveBeenCalled(); // still starting up: wait
      await act(async () => {
        bootStore.set({ ready: true, hasProfile: false });
      });
      expect(redirect).toHaveBeenCalledWith(expect.objectContaining({ href: '/' }), undefined);
      expect(screen.queryByTestId('stop-dish')).toBeNull();
    } finally {
      routerMock.Redirect = original;
      bootStore.set({ ready: true, hasProfile: true });
    }
  });

  it('keeps still with Reduce Motion', async () => {
    await setReduceMotion(true);
    await open();
    expect(screen.getByTestId('stop-protein')).toBeTruthy();
    await setReduceMotion(false);
  });
});
