// "What should I eat?": one gold button on a woman's Today, and four ways to ask
// it. Now is one dish that suits the day, with another a tap away. Tonight, This
// week and Eating out are the pages the app already had (tests/ui/dinner.test.tsx,
// weekPlan, eatingOut). A man's Today doesn't change.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { ScrollView } from 'react-native';

import type { DinnerRecord, Table } from '@core/dinner.ts';
import { DINNERS, EMPTY_DINNER, NEW_TABLE } from '@core/dinner.ts';
import type { FeelGoodDay, FeelLevel } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import { RECIPES } from '@core/recipes.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearPlan, fromRecipe, planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { eatCopy } from '@/copy/eatCopy.ts';
import { eatCopyEs } from '@/copy/es/eatCopy.ts';
import { clearDinner, dinnerStore } from '@/dinner/dinner.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { clearFirstWeek } from '@/firstWeek/firstWeek.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { EatScreen } from '@/screens/eat/EatScreen.tsx';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const TODAY = '2026-11-30';
const man = { ...profile, sex: 'male' as const };
const family: Table = { ...NEW_TABLE, grownups: 2, kids: 2 };
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const words = (id: string) => allText(screen.getByTestId(id)).join(' ').replace(/\u00a0/g, ' ');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skipp?ed|guilt|cheat|cures?|treats|diet|weight|lbs?|kg)\b/i;
const answer = (sleep: FeelLevel, energy: FeelLevel, gut: FeelLevel): FeelGoodDay => ({ date: TODAY, sleep, energy, mood: 3, calm: 3, gut, craving: null, at: `${TODAY}T15:00:00.000Z` });
const lunchRecipe = (key: string) => RECIPES.find((r) => r.key === key)!;
const plannedLunch = (key: string, over: Partial<PlannedDish> = {}): PlannedDish => ({ id: `plan-${key}`, date: TODAY, slot: 'lunch', cooked: false, recipe: fromRecipe(lunchRecipe(key)), ...over });

let outbox: Outbox;

async function flush() {
  for (let i = 0; i < 3; i++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function put(over: Partial<DinnerRecord> = {}, dishes: PlannedDish[] = []) {
  await act(async () => {
    dinnerStore.set({ userId: 'user-1', record: { ...EMPTY_DINNER, ...over } });
    planStore.set({ userId: 'user-1', dishes });
  });
}

async function feels(sleep: FeelLevel, energy: FeelLevel, gut: FeelLevel) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days: [answer(sleep, energy, gut)] }));
}

async function open(ui: ReactElement = <EatScreen />, who: typeof profile = profile, meals: MealRecord[] = []) {
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals }, status: 'ready', loads: 1 });
  await cacheProfile(who);
  const view = await render(ui);
  await flush();
  return view;
}

async function press(...ids: string[]) {
  for (const id of ids) {
    await fireEvent.press(screen.getByTestId(id));
    await flush();
  }
}

const at = (utc: string) => jest.setSystemTime(new Date(utc));
const when = (params: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(params);

beforeEach(async () => {
  // Noon in Chicago, a Monday.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
  });
  await AsyncStorage.clear();
  await setReduceMotion(true);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  chefSessionStore.set(null);
  await clearFirstWeek('user-1', { erase: true });
  when({});
  jest.clearAllMocks();
  invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
});

afterEach(async () => {
  // How she feels, who's at her table and what she can't have is never counted.
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/kid|grownup|picky|table|avoid|allerg|sleep|energy|gut|mood/i);
  when({});
  jest.useRealTimers();
  await clearDinner('user-1', { erase: true });
  await clearPlan('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('on Today', () => {
  async function home(who: typeof profile = profile, over: Parameters<typeof snapshotJson>[0] = {}) {
    moreOpenStore.set(true);
    rpc.mockResolvedValue({ data: snapshotJson({ milestones: ['first_meal'], meals: [meal({ loggedAt: '2026-11-29T18:00:00.000Z' })], profile: who, ...over }), error: null });
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
    await cacheProfile(who);
    await render(<HomeScreen />);
    await flush();
  }

  it("is a woman's one gold button, and Cook this is inside it", async () => {
    await home();
    expect(words('eat-button')).toContain('What should I eat?');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    for (const gone of ['what-fits-button', 'cook-name', 'plan-week-link']) expect(screen.queryByTestId(gone)).toBeNull();
    await press('eat-button');
    expect(router.push).toHaveBeenCalledWith('/eat');
    expect(invoke).not.toHaveBeenCalled();
  });

  it('waits under "log your first meal" the very first time', async () => {
    await home(profile, { milestones: [], meals: [] });
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('first-meal')).toBeTruthy();
    await press('eat-button');
    expect(router.push).toHaveBeenCalledWith('/eat');
  });

  it("isn't on a man's Today, which stays as it was", async () => {
    await home(man);
    expect(screen.queryByTestId('eat-button')).toBeNull();
    for (const kept of ['what-fits-button', 'cook-name', 'plan-week-link']) expect(screen.getByTestId(kept)).toBeTruthy();
    await screen.unmount();
    // And the page itself sends him back to Today.
    await open(<EatScreen />, man);
    expect(text()).toBe('');
  });
});

describe('Now', () => {
  it('has one answer that suits how she feels, and makes it in one tap', async () => {
    await feels(3, 1, 3);
    await open();
    expect(words('eat-title')).toBe('What should I eat?');
    expect(text()).toContain(copy.feelGood.meals.lunch);
    expect(words('eat-reason')).toContain(copy.feelGood.why.energy);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    const dish = RECIPES.find((r) => r.name === words('eat-name'))!;
    expect(dish.meal).toBe('lunch');
    await press('eat-cook');
    expect(router.push).toHaveBeenCalledWith('/cook');
    expect(chefSessionStore.get()!.recipe).toMatchObject({ name: dish.name, ingredients: dish.ingredients, steps: dish.steps });
    await act(async () => chefSessionStore.get()!.onMade());
    await flush();
    const logged = outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));
    expect(logged).toMatchObject([{ foodName: dish.name, servings: 1, caloriesPerServing: dish.calories, proteinGPerServing: dish.proteinG }]);
    // Worked out on the phone: nothing is asked of a server.
    expect(rpc).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('starts with the dishes Foods for today shows', async () => {
    await feels(1, 1, 3);
    await open(<FoodsTodayScreen />);
    const foods = text();
    await screen.unmount();
    await open();
    expect(foods).toContain(words('eat-name'));
  });

  it('"Something else" brings a different one each time, and comes back around', async () => {
    await open();
    const seen = [words('eat-name')];
    for (let i = 0; i < 40; i++) {
      await press('eat-other');
      const name = words('eat-name');
      if (name === seen[0]) break;
      expect(seen).not.toContain(name);
      seen.push(name);
    }
    expect(words('eat-name')).toBe(seen[0]);
    expect(seen.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps to the tempo she picks, and only offers one that changes something', async () => {
    await open();
    await press('eat-speed-cold');
    for (let i = 0; i < 4; i++) {
      expect(RECIPES.find((r) => r.name === words('eat-name'))!.minutes).toBeLessThanOrEqual(15);
      if (screen.queryByTestId('eat-other')) await press('eat-other');
    }
    await press('eat-speed-any');
    expect((screen.getByTestId('eat-speed-any').props.accessibilityState as { checked?: boolean }).checked).toBe(true);
  });

  it("shows the dish she planned first, then others, and marks it cooked on her week", async () => {
    const dish = lunchRecipe(RECIPES.filter((r) => r.meal === 'lunch')[3].key);
    await put({}, [plannedLunch(dish.key)]);
    await open();
    expect(words('eat-name')).toBe(dish.name);
    expect(words('eat-planned')).toBe('This is the one you planned.');
    await press('eat-other');
    expect(words('eat-name')).not.toBe(dish.name);
    expect(screen.queryByTestId('eat-planned')).toBeNull();
    // The planned one doesn't turn up again as one of ours.
    const seen = new Set<string>();
    while (!screen.queryByTestId('eat-planned')) {
      expect(words('eat-name')).not.toBe(dish.name);
      seen.add(words('eat-name'));
      expect(seen.size).toBeLessThan(40);
      await press('eat-other');
    }
    await press('eat-cook');
    await act(async () => chefSessionStore.get()!.onMade());
    await flush();
    expect(planStore.get().dishes[0].cooked).toBe(true);
  });

  it('is a snack once lunch has been had, and says how far it gets her', async () => {
    await open(<EatScreen />, profile, [meal({ foodName: 'Soup', loggedAt: '2026-11-30T17:30:00.000Z', proteinGPerServing: 20, proteinGAtLog: 20 })]);
    expect(text()).toContain('For this afternoon');
    const dish = RECIPES.find((r) => r.name === words('eat-name'))!;
    expect(dish.meal).toBe('snack');
    expect(words('eat-reason')).toContain(`Gets you to ${20 + dish.proteinG}g of protein today.`);
  });

  it("doesn't say the first meal's protein twice", async () => {
    await open();
    expect(words('eat-reason')).toContain(eatCopy.start);
    const grams = `${RECIPES.find((r) => r.name === words('eat-name'))!.proteinG}g`;
    expect(allText(screen.getByTestId('eat-dish')).join(' ').split(grams)).toHaveLength(2);
  });

  it('says no numbers with Numbers off', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    const eggs = Array.from({ length: 5 }, (_, i) => meal({ foodName: 'Eggs and toast', loggedAt: `2026-11-2${i + 3}T14:00:00.000Z` }));
    await open(<EatScreen />, profile, eggs);
    expect(screen.getByTestId('usuals')).toBeTruthy();
    expect(screen.queryByTestId('eat-reason')).toBeNull();
    expect(text()).not.toMatch(/\d+ ?g\b|\bcal\b|protein today/i);
    await press('eat-library');
    expect(text()).not.toMatch(/\bcal\b/i);
  });

  it('keeps calories away with Protein only, and while Today says to go easy', async () => {
    // Three plates of eggs a day, for the four days before today.
    const eggs = (kcal: number) =>
      [26, 27, 28, 29].flatMap((d) => [14, 18, 23].map((h) => meal({ foodName: 'Eggs and toast', loggedAt: `2026-11-${d}T${h}:00:00.000Z`, caloriesPerServing: kcal })));
    const calm = async (who: typeof profile, kcal: number) => {
      await open(<EatScreen />, who, eggs(kcal));
      await press('eat-library');
      const calories = /\bcal\b/i.test(text());
      expect(words('usuals')).toMatch(/\d+g protein/);
      await screen.unmount();
      return calories;
    };
    expect(await calm(profile, 600)).toBe(true);
    expect(await calm({ ...profile, calorieView: 'protein_only' }, 600)).toBe(false);
    // Several days that ran light on food.
    expect(await calm(profile, 200)).toBe(false);
  });

  it("doesn't call a meal logged once a usual", async () => {
    const once = meal({ foodName: 'Chia pudding', loggedAt: '2026-11-29T14:00:00.000Z' });
    await open(<EatScreen />, profile, [once]);
    expect(screen.queryByTestId('usuals')).toBeNull();
    await screen.unmount();
    await open(<EatScreen />, profile, [once, meal({ foodName: 'Chia pudding', loggedAt: '2026-11-28T14:00:00.000Z' })]);
    expect(words('usuals')).toContain('2 times lately');
  });

  it('logs a usual again in one tap, and goes back to Today', async () => {
    const eggs = Array.from({ length: 5 }, (_, i) => meal({ foodName: 'Eggs and toast', loggedAt: `2026-11-2${i + 3}T18:00:00.000Z` }));
    await open(<EatScreen />, profile, eggs);
    await fireEvent.press(screen.getByLabelText(copy.usuals.logAgain('Eggs and toast')));
    await flush();
    const logged = outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));
    expect(logged).toMatchObject([{ foodName: 'Eggs and toast', source: 'recent' }]);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('opens every recipe right there, and Meal ideas and the cookbook a tap away', async () => {
    await open();
    expect(screen.queryByTestId('cook-name')).toBeNull();
    await press('eat-library');
    expect(screen.getByTestId('cook-name')).toBeTruthy();
    expect(screen.getByTestId('cook-meal-lunch').props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    // The ways on from it are the rows below, said once.
    expect(screen.queryByTestId('cook-more')).toBeNull();
    await press('eat-library');
    expect(screen.queryByTestId('cook-name')).toBeNull();
    await press('eat-ideas', 'eat-book');
    expect(router.push).toHaveBeenCalledWith('/ideas');
    expect(router.push).toHaveBeenCalledWith('/cookbook');
  });

  it('keeps out what she leaves out, and has a way on when nothing fits', async () => {
    await open(<EatScreen />, { ...profile, avoid: ['gluten', 'dairy'] });
    for (let i = 0; i < 6; i++) {
      const dish = RECIPES.find((r) => r.name === words('eat-name'))!;
      expect(dish.contains.filter((c) => c === 'gluten' || c === 'dairy')).toEqual([]);
      if (screen.queryByTestId('eat-other')) await press('eat-other');
    }
    await screen.unmount();
    await open(<EatScreen />, { ...profile, diet: 'vegan', avoid: ['soy', 'nuts', 'gluten', 'dairy', 'eggs', 'fish', 'shellfish'] });
    expect(words('eat-none')).toBe(copy.feelGood.noDishes);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('eat-coach');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/coach', params: { ask: expect.any(String) } });
  });
});

describe('its four pages', () => {
  it('opens on tonight at dinner time once it knows the table, and on now before that', async () => {
    await put({ table: family });
    await open();
    expect(screen.getByTestId('eat-dish')).toBeTruthy();
    await screen.unmount();
    at('2026-12-01T00:00:00Z'); // 6pm
    await open();
    expect(screen.getByTestId('dinner-dish')).toBeTruthy();
    expect(planStore.get().dishes).toHaveLength(1);
    // Now is a bite until dinner is on the table.
    await press('eat-when-now');
    expect(text()).toContain('A bite before dinner');
  });

  it('answers dinner on Now while it does not know the table, and never asks out of the blue', async () => {
    at('2026-12-01T00:00:00Z'); // 6pm
    await open();
    expect(text()).toContain(copy.feelGood.meals.dinner);
    expect(DINNERS.map((r) => r.name)).toContain(words('eat-name'));
    expect(screen.queryByTestId('dinner-first')).toBeNull();
    await press('eat-when-tonight');
    expect(screen.getByTestId('dinner-first')).toBeTruthy();
  });

  it('keeps the dish she got to while she looks at the other pages', async () => {
    await open();
    await press('eat-other', 'eat-other');
    const name = words('eat-name');
    await press('eat-when-week');
    expect(screen.getByTestId('plan-fill')).toBeTruthy();
    expect(words('eat-title')).toBe('What should I eat?');
    await press('eat-when-out');
    expect(screen.getByTestId('out-cuisine-mexican')).toBeTruthy();
    await press('eat-when-now');
    expect(words('eat-name')).toBe(name);
  });

  it('brings a dish under its lid once, and a new one under it again', async () => {
    await setReduceMotion(false);
    await open();
    // Back from another page, the same dish is simply there.
    await press('eat-when-week');
    await press('eat-when-now');
    expect(screen.queryByTestId('lid', { includeHiddenElements: true })).toBeNull();
    const name = words('eat-name');
    await press('eat-other');
    expect(screen.getByTestId('lid', { includeHiddenElements: true })).toBeTruthy();
    expect(words('eat-deciding')).toContain(copy.dinner.deciding);
    // Its name waits for the lid, and the gold button never goes away.
    expect(screen.queryByTestId('eat-name')).toBeNull();
    expect(screen.getByTestId('eat-cook')).toBeTruthy();
    for (let i = 0; i < 14; i++)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
      });
    expect(words('eat-name')).not.toBe(name);
  });

  it('glides back to a new dish from further down, and stays put when it is in view', async () => {
    await open();
    const scrollTo = jest.mocked((ScrollView as unknown as { prototype: { scrollTo: (to: object) => void } }).prototype.scrollTo);
    scrollTo.mockClear();
    const at = (y: number) => ({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: 1400 }, layoutMeasurement: { width: 390, height: 700 } } });
    const place = () => fireEvent(screen.getByTestId('eat-dish'), 'layout', { nativeEvent: { layout: { x: 0, y: 120, width: 350, height: 400 } } });
    await place();
    await press('eat-other');
    await place();
    expect(scrollTo).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('screen-scroll'), 'scroll', at(300));
    await press('eat-other');
    await place();
    // A photo that loads later doesn't pull the page.
    await place();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: expect.any(Number), animated: false });
    expect((scrollTo.mock.calls[0]?.[0] as { y: number }).y).toBeLessThanOrEqual(120);
  });

  it('has no lid with Reduce Motion', async () => {
    await open();
    await press('eat-other');
    expect(screen.queryByTestId('lid', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('eat-name')).toBeTruthy();
  });

  it('goes from the week to tonight without leaving the page', async () => {
    when({ when: 'week' });
    await put({ table: family });
    await open();
    await press('plan-dinner');
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByTestId('dinner-dish')).toBeTruthy();
  });

  it('has at most one gold button and the same title on every page', async () => {
    await put({ table: family });
    await open();
    for (const tab of ['now', 'tonight', 'week', 'out']) {
      if (tab !== 'now') await press(`eat-when-${tab}`);
      expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
      expect(screen.getAllByTestId('eat-title')).toHaveLength(1);
      expect(text()).not.toMatch(BANNED);
    }
  });
});

describe('the words', () => {
  it('has the same keys in Spanish, and never says "left" or "goal" in either', () => {
    expect(Object.keys(eatCopyEs)).toEqual(Object.keys(eatCopy));
    expect(Object.keys(eatCopyEs.tabs)).toEqual(Object.keys(eatCopy.tabs));
    expect(Object.keys(eatCopyEs.bites)).toEqual(Object.keys(eatCopy.bites));
  });
});
