// Dinner is handled, the Tonight page of "What should I eat?": opening it picks
// tonight's dinner for everyone at the table, a tap picks a different one, and
// the list, the child's plate and the cooking follow. It works on the phone alone: who's at the table is never sent
// and never counted, and a man's app doesn't change.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { Share } from 'react-native';

import { DINNERS, type DinnerRecord, EMPTY_DINNER, NEW_TABLE, type Table, thingsFor } from '@core/dinner.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearCoach, coachStore, setCoachTypingForTests } from '@/coach/coachChat.ts';
import { clearCoachMemory, coachMemoryStore } from '@/coach/coachMemory.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearPlan, fromRecipe, planStore } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { dinnerCopy } from '@/copy/dinnerCopy.ts';
import { dinnerCopyEs } from '@/copy/es/dinnerCopy.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { clearDinner, dinnerStore } from '@/dinner/dinner.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { ChefScreen } from '@/screens/cook/ChefScreen.tsx';
import { CoachScreen } from '@/screens/coach/CoachScreen.tsx';
import { EatScreen } from '@/screens/eat/EatScreen.tsx';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { PlanScreen } from '@/screens/plan/PlanScreen.tsx';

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
const KEY = 'net-ai/dinner/v1/user-1';
const man = { ...profile, sex: 'male' as const };
const family: Table = { ...NEW_TABLE, grownups: 2, kids: 2 };
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const words = (id: string) => allText(screen.getByTestId(id)).join(' ').replace(/\u00a0/g, ' ');
const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skipp?ed|guilt|cheat|cures?|treats|diet|weight|lbs?|kg)\b/i;
const recipe = (key: string) => DINNERS.find((r) => r.key === key)!;
const tonightDish = () => planStore.get().dishes.find((d) => d.date === TODAY && d.slot === 'dinner');
const list = () => shoppingStore.get().items;
const planned = (key: string, over: Partial<PlannedDish> = {}): PlannedDish => ({ id: `plan-${key}`, date: TODAY, slot: 'dinner', cooked: false, recipe: fromRecipe(recipe(key)), ...over });
const tracked = () => (track as jest.Mock).mock.calls as [string, Record<string, unknown>][];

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

beforeEach(async () => {
  // Noon in Chicago, a Monday.
  jest.useFakeTimers({
    now: new Date('2026-11-30T18:00:00Z'),
    doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
  });
  await AsyncStorage.clear();
  // The dish turns up at once; its short reveal has its own test.
  await setReduceMotion(true);
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  chefSessionStore.set(null);
  setCoachTypingForTests(0);
  (useLocalSearchParams as jest.Mock).mockReturnValue({ when: 'tonight' });
  jest.clearAllMocks();
  invoke.mockResolvedValue({ data: { status: 'fallback' }, error: null });
});

afterEach(async () => {
  // Who is at the table, what they eat and what they can't have is never counted.
  expect(JSON.stringify(tracked())).not.toMatch(/kid|grownup|picky|small|table|avoid|allerg|nuts|dairy|staple/i);
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  jest.useRealTimers();
  await clearDinner('user-1', { erase: true });
  await clearPlan('user-1', { erase: true });
  await clearShoppingList('user-1', { erase: true });
  await clearFeelGood('user-1', { erase: true });
  await clearCoach('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('the first time', () => {
  it("asks who's at the table once, then decides, and keeps the answer on the phone", async () => {
    await open();
    expect(words('eat-title')).toBe('What should I eat?');
    expect(words('dinner-first')).toBe(dinnerCopy.lineFirst);
    expect(text()).toContain("Who's at your table?");
    expect(screen.queryByTestId('dinner-picky')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('dinner-kids-more');
    expect(text()).toContain('Your kid is picky');
    await press('dinner-picky', 'dinner-sure-pasta', 'dinner-avoid-shellfish');
    expect(checked('dinner-sure-pasta')).toBe(true);
    expect(text()).not.toMatch(BANNED);
    await press('dinner-decide');
    const dish = tonightDish();
    expect(dish).toBeDefined();
    expect(words('dinner-name')).toBe(dish!.recipe.name);
    expect(screen.queryByTestId('dinner-first')).toBeNull();
    expect(screen.queryByTestId('dinner-kid')).toBeNull();
    await press('dinner-open-kids');
    expect(words('dinner-kid')).toContain('You choose what goes on the plate.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as DinnerRecord;
    expect(saved.table).toEqual({ ...NEW_TABLE, kids: 1, picky: true, sure: ['pasta'], avoid: ['shellfish'] });
    expect(tracked()).toEqual([['plan_filled', { slot: 'dinner', count: 1 }]]);
    expect(rpc).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it('does not ask again about what she leaves out herself, and drops a food that someone cannot have', async () => {
    await open(<EatScreen />, { ...profile, avoid: ['dairy'] });
    expect(screen.queryByTestId('dinner-avoid-dairy')).toBeNull();
    expect(words('dinner-avoid-yours')).toContain('What you leave out counts already');
    await press('dinner-kids-more');
    expect(screen.queryByTestId('dinner-sure-cheese')).toBeNull();
    await press('dinner-sure-bread', 'dinner-avoid-gluten');
    expect(screen.queryByTestId('dinner-sure-bread')).toBeNull();
    await press('dinner-decide');
    expect(dinnerStore.get().record.table?.sure).toEqual([]);
    expect(DINNERS.find((r) => r.name === tonightDish()!.recipe.name)!.contains).not.toEqual(expect.arrayContaining(['gluten']));
  });
});

describe('deciding', () => {
  it('picks as the page opens, and "Something else" brings a different one each time', async () => {
    await put({ table: family });
    await open();
    expect(words('dinner-table')).toContain('For 2 grown-ups and 2 kids');
    expect(screen.queryByTestId('dinner-decide')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    const seen = [tonightDish()!.recipe.name];
    for (let i = 0; i < 4; i++) {
      await press('dinner-other');
      seen.push(tonightDish()!.recipe.name);
      expect(words('dinner-name')).toBe(seen.at(-1));
    }
    expect(new Set(seen).size).toBe(5);
    expect(planStore.get().dishes.filter((d) => d.date === TODAY)).toHaveLength(1);
    // Counted once, however often she changes her mind.
    expect(tracked().filter(([event]) => event === 'plan_filled')).toHaveLength(1);
  });

  it('keeps to the tempo she picks', async () => {
    await put({ table: family });
    await open();
    await press('dinner-speed-cold');
    expect(checked('dinner-speed-cold')).toBe(true);
    expect(tonightDish()!.recipe.minutes).toBeLessThanOrEqual(15);
    await press('dinner-other');
    expect(checked('dinner-speed-cold')).toBe(true);
    // A dish that suits the new tempo stays where it is.
    const name = tonightDish()!.recipe.name;
    await press('dinner-speed-quick');
    expect(tonightDish()!.recipe.name).toBe(name);
    expect(checked('dinner-speed-quick')).toBe(true);
  });

  it('turns through a few before it lands, only when a new one was just picked', async () => {
    await setReduceMotion(false);
    await put({ table: family });
    await open();
    expect(words('dinner-deciding')).toContain('Deciding');
    expect(screen.queryByTestId('dinner-name')).toBeNull();
    // Each turn sets the next one going, so time passes a little at a time.
    for (let i = 0; i < 20; i++)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
      });
    expect(words('dinner-name')).toBe(tonightDish()!.recipe.name);
    await screen.unmount();
    await open();
    expect(screen.queryByTestId('dinner-deciding')).toBeNull();
    expect(screen.getByTestId('dinner-name')).toBeTruthy();
  });

  it('takes the night off, and changes its mind', async () => {
    await put({ table: family }, [planned('beef-tacos')]);
    await open();
    await press('dinner-open-list', 'dinner-list');
    expect(list().length).toBeGreaterThan(0);
    await press('dinner-off');
    expect(words('dinner-ask')).toContain('The night off');
    expect(tonightDish()).toBeUndefined();
    expect(list()).toEqual([]);
    await press('dinner-decide');
    expect(tonightDish()).toBeDefined();
    expect(words('dinner-name')).toBe(tonightDish()!.recipe.name);
  });

  it('answers how her day is going', async () => {
    await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days: [{ date: TODAY, sleep: 3, energy: 3, mood: 3, calm: 3, gut: 1, craving: null, at: `${TODAY}T15:00:00.000Z` }] }));
    await put({ table: { ...NEW_TABLE, grownups: 2 } });
    await open();
    expect(words('dinner-reason')).toContain(copy.feelGood.why.gut);
    expect(text()).not.toMatch(/gochujang|jerk|curry|salsa/i);
  });

  it('finds something for the hardest table, and has a way on when nothing of ours fits', async () => {
    const hard = { ...family, avoid: ['dairy', 'gluten', 'nuts', 'eggs', 'fish', 'shellfish', 'soy'] as Table['avoid'], noMeat: true };
    const vegan = { ...profile, practices: ['kosher'] as typeof profile.practices, diet: 'vegan' as const };
    await put({ table: hard });
    await open(<EatScreen />, vegan);
    const only = DINNERS.find((r) => r.name === tonightDish()!.recipe.name)!;
    expect(only.contains).toEqual([]);
    await screen.unmount();
    // She told Coach what else she leaves out, and that was the last of them.
    await put({ table: hard });
    await act(async () => coachMemoryStore.set((s) => ({ ...s, on: true, items: ['beans', 'lentils', 'chickpeas', 'tofu'].map((food, n) => ({ id: `m${n}`, kind: 'nope' as const, text: `No ${food}`, source: 'you' as const, at: `${TODAY}T15:00:00.000Z` })) })));
    await open(<EatScreen />, vegan);
    expect(tonightDish()).toBeUndefined();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('dinner-coach');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/coach', params: { ask: 'dinner' } });
    await clearCoachMemory('user-1', { erase: true });
  });
});

describe('what was planned already', () => {
  it('shows the dish from her week, and says so', async () => {
    await put({ table: family }, [planned('sheet-pan-salmon')]);
    await open();
    expect(words('dinner-name')).toBe('Sheet-pan salmon and broccoli');
    expect(words('dinner-planned')).toBe('This is the one you planned.');
    expect(screen.queryByTestId('dinner-deciding')).toBeNull();
  });

  it('warns when someone cannot have it', async () => {
    await put({ table: { ...family, avoid: ['fish'] } }, [planned('sheet-pan-salmon')]);
    await open();
    expect(words('dinner-clash')).toContain("This one has fish, which someone at your table can't have.");
    await press('dinner-other');
    expect(screen.queryByTestId('dinner-clash')).toBeNull();
    expect(DINNERS.find((r) => r.name === tonightDish()!.recipe.name)!.contains).not.toContain('fish');
  });

  it('keeps her own recipe the way she wrote it, and asks her to check it', async () => {
    const own: PlannedDish = { id: 'own', date: TODAY, slot: 'dinner', cooked: false, recipe: { name: "Grandma's rice", proteinG: 30, calories: 500, minutes: 25, ingredients: ['1 onion', '2 cups rice'], steps: ['Cook.'] } };
    await put({ table: { ...family, avoid: ['nuts'] } }, [own]);
    await open();
    expect(words('dinner-own')).toContain("This one isn't from our dinners");
    await press('dinner-open-list');
    expect(words('dinner-need')).toContain('2 cups rice');
    expect(text()).toContain('These amounts are the way your recipe has them.');
    await press('dinner-list');
    expect(list().map((i) => i.text)).toEqual(['1 onion', '2 cups rice']);
  });
});

describe('the kitchen', () => {
  it('sizes everything for the table, and puts the rest on the shopping list', async () => {
    await put({ table: family }, [planned('beef-tacos')]);
    await open();
    const lines = thingsFor(recipe('beef-tacos'), 3).map((x) => x.line);
    expect(words('dinner-list-line')).toBe(dinnerCopy.toGet(lines.length));
    await press('dinner-open-list');
    for (const line of lines) expect(words('dinner-need')).toContain(line);
    await press('dinner-have-0');
    expect(checked('dinner-have-0')).toBe(true);
    await press('dinner-list');
    expect(list().map((i) => i.text).sort()).toEqual(lines.slice(1).sort());
    expect(words('dinner-list-line')).toBe(dinnerCopy.listReady);
    await press('dinner-see-list');
    expect(router.push).toHaveBeenCalledWith('/shopping');
    // Found one in the cupboard after all.
    await press('dinner-have-1');
    expect(list().map((i) => i.text)).not.toContain(lines[1]);
  });

  it('clears the list of a dish that is not happening, and sizes it again when the table changes', async () => {
    await put({ table: family }, [planned('beef-tacos')]);
    await open();
    await press('dinner-open-list', 'dinner-list');
    await press('dinner-table', 'dinner-kids-more', 'dinner-kids-more', 'dinner-save-table');
    const four = thingsFor(recipe('beef-tacos'), 4).map((x) => x.line);
    expect(list().map((i) => i.text).sort()).toEqual([...four].sort());
    await press('dinner-other');
    expect(list()).toEqual([]);
  });

  it('remembers oils and spices for the next night', async () => {
    await put({ table: family }, [planned('chicken-stir-fry')]);
    await open();
    const things = thingsFor(recipe('chicken-stir-fry'), 3);
    await press('dinner-open-list');
    await press(`dinner-have-${things.findIndex((x) => x.key === 'sesame oil')}`);
    expect(dinnerStore.get().record.staples).toEqual(['sesame oil']);
    await press('dinner-have-0');
    expect(dinnerStore.get().record.staples).toEqual(['sesame oil']);
  });

  it('cooks for the table, and logs one plate of it', async () => {
    await put({ table: family }, [planned('beef-tacos')]);
    const view = await open();
    await press('dinner-open-list', 'dinner-have-0', 'dinner-cook');
    expect(router.push).toHaveBeenCalledWith('/cook');
    const session = chefSessionStore.get()!;
    expect(session.recipe.ingredients).toEqual(thingsFor(recipe('beef-tacos'), 3).map((x) => x.line));
    expect(session.keep?.ingredients).toEqual(recipe('beef-tacos').ingredients);
    expect(session.have).toEqual([0]);
    await act(async () => session.onMade());
    await flush();
    const logged = outbox.ops().flatMap((op) => (op.kind === 'meal_insert' ? [op.meal] : []));
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ foodName: recipe('beef-tacos').name, servings: 1, caloriesPerServing: recipe('beef-tacos').calories, proteinGPerServing: recipe('beef-tacos').proteinG });
    expect(words('dinner-finished')).toContain("Dinner's done");
    expect(words('dinner-done')).toContain('It keeps 3 to 4 days.');
    await view.unmount();
    await render(<ChefScreen />);
    await flush();
    expect(text()).toContain(session.recipe.ingredients[1]);
  });

  it('sends the recipe to whoever is cooking, with nothing about her day', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await put({ table: { ...family, small: true, sure: ['rice'] } }, [planned('chicken-stir-fry')]);
    await open();
    await press('dinner-send');
    const { message } = share.mock.calls[0][0] as { message: string };
    expect(message).toContain('Tonight: Chicken veggie stir-fry');
    expect(message).toContain('For 2 grown-ups and 2 kids');
    for (const { line } of thingsFor(recipe('chicken-stir-fry'), 3)) expect(message).toContain(`- ${line}`);
    expect(message).toContain('1. ');
    expect(message).toContain('For the kids:');
    expect(message).not.toMatch(/tummy|energy|period|protein|calorie/i);
    share.mockRestore();
  });
});

describe("the child's plate", () => {
  it('says how to plate it, what they know, and what to cut for ages 1 to 3', async () => {
    await put({ table: { ...family, small: true, sure: ['pasta'] } }, [planned('turkey-meatball-spaghetti')]);
    await open();
    expect(text()).toContain(dinnerCopy.kidLine(true));
    await press('dinner-open-kids');
    expect(words('dinner-kid-plate')).toContain(dinnerCopy.plates['turkey-meatball-spaghetti']);
    expect(words('dinner-kid-sure')).toContain(dinnerCopy.know.pasta);
    expect(words('dinner-kid-small')).toContain('Babies under 1 need their own food.');
    expect(words('dinner-kid-rule')).toContain('They choose how much');
  });

  it('is not there at a table without children', async () => {
    await put({ table: { ...NEW_TABLE, grownups: 2 } }, [planned('turkey-meatball-spaghetti')]);
    await open();
    expect(screen.queryByTestId('dinner-open-kids')).toBeNull();
    await press('dinner-open-list', 'dinner-open-tips');
    expect(text()).not.toMatch(/\bkids?\b/i);
  });
});

describe('on Today', () => {
  async function home(who: typeof profile = profile, meals: MealRecord[] = []) {
    moreOpenStore.set(true);
    rpc.mockResolvedValue({ data: snapshotJson({ milestones: ['first_meal'], meals, profile: who }), error: null });
    homeDataStore.set({ server: null, status: 'idle', loads: 0 });
    await cacheProfile(who);
    await render(<HomeScreen />);
    await flush();
  }

  it("asks what's for dinner from 2pm, and decides without leaving her on Today", async () => {
    at('2026-11-30T19:00:00Z'); // 1pm
    await put({ table: family });
    await home();
    expect(screen.queryByTestId('dinner-ask-card')).toBeNull();
    await screen.unmount();
    at('2026-11-30T23:00:00Z'); // 5pm
    await home();
    expect(words('dinner-ask-card')).toContain("One tap, and it's decided for 2 grown-ups and 2 kids.");
    await press('dinner-ask-decide');
    expect(tonightDish()).toBeDefined();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/eat', params: { when: 'tonight', fresh: '1' } });
    expect(words('tonight-card')).toContain('For 2 grown-ups and 2 kids');
    await press('tonight-cook');
    const dish = DINNERS.find((r) => r.name === tonightDish()!.recipe.name)!;
    expect(chefSessionStore.get()!.recipe.ingredients).toEqual(thingsFor(dish, 3).map((x) => x.line));
  });

  it("opens the page first when it doesn't know the table yet", async () => {
    at('2026-11-30T23:00:00Z');
    await home();
    expect(words('dinner-ask-card')).toContain('One tap decides it for everyone at your table.');
    await press('dinner-ask-decide');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/eat', params: { when: 'tonight' } });
    expect(tonightDish()).toBeUndefined();
  });

  it('is quiet once dinner is logged, on a night off, and late in the evening', async () => {
    at('2026-12-01T01:00:00Z'); // 7pm
    await put({ table: family });
    await home(profile, [meal({ foodName: 'Chili', loggedAt: '2026-12-01T00:30:00.000Z' })]);
    expect(screen.queryByTestId('dinner-ask-card')).toBeNull();
    await screen.unmount();
    await put({ table: family, tonight: { date: TODAY, speed: 'any', seen: [], have: [], off: true } });
    await home();
    expect(screen.queryByTestId('dinner-ask-card')).toBeNull();
    await screen.unmount();
    at('2026-12-01T04:30:00Z'); // 10:30pm
    await put({ table: family });
    await home();
    expect(screen.queryByTestId('dinner-ask-card')).toBeNull();
  });

  it("isn't in a man's app, unless he turned on the check-in", async () => {
    at('2026-11-30T23:00:00Z');
    await put({ table: family });
    await home(man);
    expect(screen.queryByTestId('dinner-ask-card')).toBeNull();
    await screen.unmount();
    await open(<EatScreen />, man);
    expect(text()).toBe('');
    await screen.unmount();
    await open(<PlanScreen />, man);
    expect(screen.queryByTestId('plan-dinner')).toBeNull();
    expect(screen.queryByTestId('plan-for-table')).toBeNull();
    await screen.unmount();
    await act(async () => feelGoodStore.set({ userId: 'user-1', on: true, topics: [], asked: true, days: [] }));
    await home(man);
    expect(screen.getByTestId('dinner-ask-card')).toBeTruthy();
  });
});

describe('the week, Foods for today and Coach', () => {
  it('fills a week that suits the table, and shops and cooks for all of them', async () => {
    await put({ table: { ...family, avoid: ['shellfish'], noMeat: true } });
    await open(<PlanScreen />);
    expect(screen.getByTestId('plan-dinner')).toBeTruthy();
    expect(words('plan-for-table')).toBe('Dinners and the shopping are sized for 2 grown-ups and 2 kids.');
    await press('plan-fill');
    const dishes = planStore.get().dishes;
    expect(new Set(dishes.map((d) => d.recipe.name)).size).toBe(7);
    for (const d of dishes) {
      const r = DINNERS.find((x) => x.name === d.recipe.name)!;
      expect(r.contains).not.toContain('shellfish');
      expect(r.diet).not.toBe('any');
    }
    expect(screen.queryByTestId('plan-dinner')).toBeNull();
    await press('plan-shop');
    const first = DINNERS.find((r) => r.name === dishes[0].recipe.name)!;
    expect(list().filter((i) => i.dish === first.name).map((i) => i.text).sort()).toEqual(thingsFor(first, 3).map((x) => x.line).sort());
  });

  it('is one tap from Foods for today, for the people who have it', async () => {
    await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days: [{ date: TODAY, sleep: 3, energy: 3, mood: 3, calm: 3, gut: 3, craving: null, at: `${TODAY}T15:00:00.000Z` }] }));
    await open(<FoodsTodayScreen />);
    await press('foods-dinner');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/eat', params: { when: 'tonight' } });
  });

  async function ask(question: string, who: typeof profile = profile) {
    await open(<CoachScreen />, who);
    await fireEvent.changeText(screen.getByTestId('coach-input'), question);
    await press('coach-send');
    await flush();
    return coachStore.get().messages.at(-1)!;
  }

  it('answers "What\'s for dinner?" with the page that decides it', async () => {
    const answer = await ask("What's for dinner?");
    expect(answer.text).toBe(copy.dinner.coachDinner);
    expect(answer.actions?.map((a) => a.kind)).toContain('dinner');
  });

  it('answers a picky child with what helps, without asking the AI', async () => {
    const answer = await ask("My kid won't eat anything");
    expect(answer.text).toBe(copy.dinner.coachPicky);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('knows it is the child who is not eating, and hears it when it is about her', async () => {
    speakForTests('es');
    expect((await ask('Mi hijo no quiere comer nada')).text).toBe(dinnerCopyEs.coachPicky);
    speakForTests('en');
    const hers = await ask("My kid won't eat dinner and I haven't eaten in 3 days");
    expect(hers.text).toBe(copy.coachChat.reply.care);
    expect(hers.actions?.map((a) => a.kind)).toContain('support');
  });

  it("does not offer the page in a man's chat", async () => {
    const answer = await ask("What's for dinner?", man);
    expect(answer.actions?.map((a) => a.kind) ?? []).not.toContain('dinner');
  });
});
