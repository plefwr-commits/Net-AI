// Her stage: a day of plates for a pregnancy, the first year with a baby, and
// perimenopause and after. The plates are ready when she arrives, stay as she saw
// them, leave out what she can't face, and agree with every other page. The phone
// checks what the AI makes, and nothing about where she is ever leaves it.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import type { BabyDay, BabyPlan } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import { type DinnerRecord, EMPTY_DINNER, NEW_TABLE } from '@core/dinner.ts';
import type { FeelGoodDay, HelpTopic } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { HOUSE_DISHES, leftOutNow } from '@core/recipes.ts';
import { STAGE_DISHES } from '@core/stageDishes.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearBaby } from '@/baby/baby.ts';
import { badgeQueueStore } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearPlan, fromRecipe, planStore } from '@/cook/weekPlan.ts';
import { clearCycle } from '@/cycle/cycle.ts';
import { clearDinner, dinnerStore } from '@/dinner/dinner.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { levelUpStore } from '@/levels/levelState.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { clearHerMeals, herMealsStore, type HerMealsData, loadHerMeals } from '@/meal/herMeals.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { clearMove } from '@/move/move.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { EatScreen } from '@/screens/eat/EatScreen.tsx';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { MealsScreen } from '@/screens/plates/MealsScreen.tsx';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  const invoke = jest.fn();
  return { getSupabase: () => ({ rpc, functions: { invoke } }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
const invoke = getSupabase().functions.invoke as unknown as jest.Mock;
const clean = (s: string) => s.replace(/\u00a0/g, ' ').replace(/[\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}]/gu, '');
const text = () => clean(allText(screen.toJSON()).join(' | '));
const words = (id: string) => clean(allText(screen.getByTestId(id)).join(' ')).trim();
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|cure|treats|weight|calories|kcal|bounce back|snap back|body back)\b/i;
const TODAY = '2026-11-30';
const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
const mama = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
const older = { ...profile, birthDate: '1976-03-02' };
const man = { ...profile, sex: 'male' as const };

/** On November 30, 2026: 9, 22 and 32 weeks. */
const DUE = { first: '2027-07-05', second: '2027-03-30', third: '2027-01-25' };
const expecting = (due: string): BabyPlan => ({ kind: 'expecting', due });
const born = (n: number, feeding = true): BabyPlan => ({ kind: 'born', on: addDays(TODAY, -n), feeding });

/** Where she is, how she feels and what she can't face never leave the phone. */
function expectNothingSent() {
  const sent = JSON.stringify([(track as jest.Mock).mock.calls, invoke.mock.calls, rpc.mock.calls]);
  expect(sent).not.toMatch(/pregnan|baby|born|birth|trimester|menopaus|breastfe|headache|nausea|queasy|flash|2027|smell|hotFood|hot food|notNow|leave|iron|choline|folate/i);
}

let outbox: Outbox;

async function her(topics: HelpTopic[], over: { plan?: BabyPlan; days?: BabyDay[]; feels?: FeelGoodDay[]; meals?: Partial<HerMealsData>; dinner?: Partial<DinnerRecord>; dishes?: PlannedDish[] } = {}) {
  await clearBaby('user-1', { erase: true });
  await clearHerMeals('user-1', { erase: true });
  if (over.plan) await AsyncStorage.setItem('net-ai/baby/v1/user-1', JSON.stringify({ plan: over.plan, days: over.days ?? [] }));
  if (over.meals) await AsyncStorage.setItem('net-ai/her-meals/v1/user-1', JSON.stringify(over.meals));
  await act(async () => {
    feelGoodStore.set({ userId: 'user-1', on: null, topics, asked: true, days: over.feels ?? [] });
    dinnerStore.set({ userId: 'user-1', record: { ...EMPTY_DINNER, ...over.dinner } });
    planStore.set({ userId: 'user-1', dishes: over.dishes ?? [] });
  });
}

const kept = async () => JSON.parse((await AsyncStorage.getItem('net-ai/her-meals/v1/user-1')) ?? 'null') as HerMealsData | null;

async function flush() {
  for (let i = 0; i < 3; i++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

async function open(node: ReactElement, who: typeof profile, meals: ReturnType<typeof meal>[] = []) {
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals, recentWorkouts: [] }, status: 'ready', loads: 1 });
  await cacheProfile(who);
  await render(node);
  await flush();
}

async function openHome(who: typeof profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }], meals: [], profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    momentStore.set(null);
  });
}

/** The dish on a plate, by its key. */
function on(meal: (typeof MEALS)[number]): string {
  const row = screen.queryByTestId(`plate-${meal}`);
  if (!row) return '';
  return HOUSE_DISHES.find((r) => screen.queryByTestId(`plate-dish-${r.key}`) && clean(allText(row).join(' ')).includes(r.name))?.key ?? '';
}
const day = () => MEALS.map(on);
const dish = (key: string) => HOUSE_DISHES.find((r) => r.key === key)!;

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
  for (const clear of [clearMove, clearBaby, clearCycle, clearFeelGood, clearChanges, clearHerMeals, clearDinner, clearPlan, clearShoppingList, clearCalm]) await clear('user-1', { erase: true });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  appOpenStore.set({ openId: 1, momentShown: false });
  chefSessionStore.set(null);
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Meals for her stage', () => {
  it('has four plates ready for where she is, and says what they bring and why', async () => {
    const stages: [HelpTopic, BabyPlan | undefined, string, string][] = [
      ['baby', expecting(DUE.first), '9 weeks pregnant. On a hard day, whatever stays down is a good meal.', "For your baby's brain and spine"],
      ['baby', expecting(DUE.second), '22 weeks pregnant. Four plates a day', 'Your body is making a lot of extra blood.'],
      ['baby', expecting(DUE.third), '32 weeks pregnant. Easy plates', 'Keeps things moving when everything slows down.'],
      ['baby', born(20), 'Quick plates, many of them for one hand', 'You pass it on to your baby in your milk.'],
      ['baby', born(200, false), 'Real food in little time, for days that ask a lot.', 'For healing, and for arms that carry all day.'],
      ['perimenopause', undefined, 'Protein through the day', 'Some at every meal helps you keep muscle.'],
    ];
    for (const [topic, plan, line, why] of stages) {
      await her([topic], { plan });
      await open(<MealsScreen />, plan ? mama : older);
      expect(text()).toContain(line);
      expect(day().filter(Boolean)).toHaveLength(4);
      expect(new Set(day()).size).toBe(4);
      expect(words('plates-brings')).toContain(why);
      expect(words('plates-start')).toContain('A start, not a limit. Eat more whenever you are hungry.');
      expect(countPrimaryButtons(screen.toJSON())).toBe(1);
      expect(text()).not.toMatch(BANNED);
      await screen.unmount();
    }
    expectNothingSent();
  });

  it('keeps the day the way she saw it, also after she logs a meal', async () => {
    await her(['baby'], { plan: expecting(DUE.second) });
    await open(<MealsScreen />, mama);
    const seen = day();
    expect((await kept())?.days[0]).toMatchObject({ date: TODAY, held: { breakfast: seen[0], dinner: seen[3] } });
    await screen.unmount();
    await open(<MealsScreen />, mama, [meal({ loggedAt: '2026-11-30T17:40:00.000Z' })]);
    expect(day()).toEqual(seen);
    expect(screen.getByTestId('plate-had-lunch')).toBeTruthy();
    expect(words('plates-make')).toBe('Make the snack');
  });

  it('brings another idea for one meal and leaves the rest', async () => {
    await her(['perimenopause']);
    await open(<MealsScreen />, older);
    const before = day();
    await press('plate-another-dinner');
    const after = day();
    expect(after[3]).not.toBe(before[3]);
    expect(after.slice(0, 3)).toEqual(before.slice(0, 3));
    await press('plate-another-dinner');
    expect([before[3], after[3]]).not.toContain(on('dinner'));
    expect((await kept())?.days[0]?.picked.dinner).toBe(on('dinner'));
    expectNothingSent();
  });

  it('leaves out what she cannot face everywhere, until she takes it off again', async () => {
    await her(['baby'], { plan: expecting(DUE.first), days: [{ date: TODAY, signs: ['queasy'] }] });
    await open(<MealsScreen />, mama);
    await press('plates-out', 'plates-out-smells', 'plates-out-hotFood', 'plates-out-meat');
    expect((await kept())?.notNow).toEqual(['smells', 'hotFood', 'meat']);
    expect(words('plates-out')).toContain('3 things out for now.');
    expect(day().filter(Boolean)).toHaveLength(4);
    for (const key of day()) expect([key, leftOutNow(dish(key), ['smells', 'hotFood', 'meat'])]).toEqual([key, false]);
    // Red meat can't be picked for the AI either.
    expect(screen.queryByTestId('plates-ai-base-beef')).toBeNull();
    await screen.unmount();
    await open(<FoodsTodayScreen />, mama);
    const shown = HOUSE_DISHES.filter((r) => text().includes(r.name));
    expect(shown.length).toBeGreaterThan(2);
    for (const r of shown) expect([r.key, leftOutNow(r, ['smells', 'hotFood', 'meat'])]).toEqual([r.key, false]);
    await screen.unmount();
    await open(<MealsScreen />, mama);
    await press('plates-out', 'plates-out-meat', 'plates-out-smells', 'plates-out-hotFood');
    expect((await kept())?.notNow).toEqual([]);
    expectNothingSent();
  });

  it('says so kindly when few of ours fit, and points to what can help', async () => {
    await her(['perimenopause']);
    await open(<MealsScreen />, { ...older, diet: 'vegan', avoid: ['nuts', 'gluten', 'soy'] } as typeof profile);
    expect(day().filter(Boolean).length).toBeLessThan(4);
    expect(words('plates-few')).toContain('Net AI can make something new for you, just below.');
    expect(screen.getByTestId('plates-ai-make')).toBeTruthy();
  });

  it('says to call first on a day with a headache or swelling', async () => {
    await her(['baby'], { plan: expecting(DUE.third), days: [{ date: TODAY, signs: ['headache'] }] });
    await open(<MealsScreen />, mama);
    expect(screen.getByTestId('baby-call')).toBeTruthy();
  });

  it('shows no amounts with Numbers off', async () => {
    await her(['baby'], { plan: expecting(DUE.second) });
    await act(async () => calmStore.set({ ...calmStore.get(), userId: 'user-1', numbersOff: true }));
    await open(<MealsScreen />, mama);
    expect(words('plates-brings')).not.toMatch(/\d/);
    expect(words('plates-day')).not.toMatch(/protein/i);
  });

  it('cooks the next plate from the gold button, and offers tomorrow when the day is done', async () => {
    await her(['perimenopause']);
    await open(<MealsScreen />, older);
    expect(words('plates-make')).toBe('Make lunch');
    await press('plates-make');
    expect(chefSessionStore.get()?.recipe.name).toBe(dish(on('lunch')).name);
    expect(router.push).toHaveBeenCalledWith('/cook');
    await screen.unmount();
    // Half past eight at night, and all four are behind her.
    jest.setSystemTime(new Date('2026-12-01T02:30:00Z'));
    await open(
      <MealsScreen />,
      older,
      ['2026-11-30T14:00:00.000Z', '2026-11-30T18:30:00.000Z', '2026-11-30T21:30:00.000Z', '2026-12-01T00:30:00.000Z'].map((loggedAt) => meal({ loggedAt })),
    );
    for (const m of MEALS) expect(screen.getByTestId(`plate-had-${m}`)).toBeTruthy();
    expect(screen.queryByTestId('plates-make')).toBeNull();
    expect(screen.queryByTestId('plates-shop')).toBeNull();
    expect(words('plates-tomorrow')).toBe('See tomorrow');
    await press('plates-tomorrow');
    expect(screen.getByTestId('plates-tomorrow-shop')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });
});

describe('tomorrow and the shopping list', () => {
  it('has other plates tomorrow, and keeps them once the food is on the list', async () => {
    await her(['baby'], { plan: born(60), dinner: { table: { ...NEW_TABLE, grownups: 2, kids: 0 } } });
    await open(<MealsScreen />, mama);
    const today = day();
    await press('plates-when-tomorrow');
    const tomorrow = day();
    expect(tomorrow.filter((k) => today.includes(k)).length).toBeLessThanOrEqual(1);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('plates-tomorrow-shop');
    expect(words('plates-shopped')).toMatch(/Added \d+ things to your list\. These plates are saved\./);
    expect(shoppingStore.get().items.length).toBeGreaterThan(8);
    expect((await kept())?.days.find((d) => d.date === addDays(TODAY, 1))?.picked).toMatchObject({ breakfast: tomorrow[0], dinner: tomorrow[3] });
    await press('plates-tomorrow-shop');
    expect(router.push).toHaveBeenCalledWith('/shopping');
    await screen.unmount();
    // Tomorrow comes, and they are still hers.
    jest.setSystemTime(new Date('2026-12-01T18:00:00Z'));
    await open(<MealsScreen />, mama);
    expect(day()).toEqual(tomorrow);
    expectNothingSent();
  });

  it('puts a dish from her own week in its place, with nothing to swap', async () => {
    const own: PlannedDish = { id: 'p1', date: TODAY, slot: 'dinner', cooked: false, recipe: { ...fromRecipe(dish('turkey-chili')), name: 'Grandma Ana soup', ingredients: ['1 cup rice', '1 chicken'] } };
    await her(['perimenopause'], { dishes: [own] });
    await open(<MealsScreen />, older);
    expect(words('plate-dinner')).toContain('Grandma Ana soup');
    expect(words('plate-dinner')).toContain('From your week.');
    expect(screen.queryByTestId('plate-another-dinner')).toBeNull();
    expect(words('plates-brings')).toContain('What your own dish brings comes on top of this.');
  });

  it('never keeps a risky planned dish on the page while pregnant', async () => {
    const risky: PlannedDish = { id: 'p1', date: TODAY, slot: 'lunch', cooked: false, recipe: { ...fromRecipe(dish('turkey-chili')), name: 'Raw tuna poke', ingredients: ['5 oz raw tuna', '1 cup rice'], steps: ['Slice the raw tuna.'] } };
    await her(['baby'], { plan: expecting(DUE.second), dishes: [risky] });
    await open(<MealsScreen />, mama);
    expect(text()).not.toContain('Raw tuna poke');
    expect(on('lunch')).not.toBe('');
  });
});

describe('something new from the AI', () => {
  const idea = (name: string, ingredients: string[], steps = ['Put it all in a bowl.']) => ({ name, hook: 'Made for today', portion: '1 bowl', calories: 480, protein_g: 30, minutes: 12, ingredients, steps });

  it('hears a meal and foods to use, nothing about her, and the phone checks every dish', async () => {
    invoke.mockResolvedValue({
      data: {
        status: 'ok',
        ideas: [
          idea('Raw salmon poke', ['5 oz raw salmon', '1 cup rice'], ['Slice the raw salmon.']),
          idea('Chicken rice bowl', ['5 oz cooked chicken', '1 cup rice']),
          idea('Lentil and spinach bowl', ['1 cup cooked lentils', '2 cups spinach', '1/2 cup yogurt']),
        ],
      },
      error: null,
    });
    await her(['baby'], { plan: expecting(DUE.second), meals: { notNow: ['chicken'], days: [] } });
    await open(<MealsScreen />, mama);
    expect(screen.queryByTestId('plates-ai-base-chicken')).toBeNull();
    expect(words('plates-ai-private')).toContain('what you leave out for now stay on this phone');
    expect(words('plates-ai-private')).toContain('your plan says pregnant or breastfeeding');
    await press('plates-ai-meal-dinner', 'plates-ai-base-beans', 'plates-ai-make');
    const [name, { body }] = invoke.mock.calls[0];
    expect(name).toBe('meal-ideas');
    expect(body).toMatchObject({ meal: 'dinner', taste: { proteins: ['beans'], styles: [], move: null, moveMinutes: null } });
    expect(words('plates-ai-checked')).toContain('foods to skip while pregnant');
    const made = words('plates-ai-made');
    expect(made).toContain('Lentil and spinach bowl');
    expect(made).toContain('Brings iron and calcium.');
    expect(made).not.toMatch(/poke|Chicken/);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(track).toHaveBeenCalledWith('meal_ideas_dealt', { meal: 'dinner', count: 3 });
    expectNothingSent();
    await press('plates-ai-cook-0');
    expect(chefSessionStore.get()?.recipe.name).toBe('Lentil and spinach bowl');
  });

  it('asks for cold kinds of dish on a no-hot-food day, and says when none fit', async () => {
    invoke.mockResolvedValue({ data: { status: 'ok', ideas: [idea('Bean stew', ['1 cup beans'], ['Simmer the beans.'])] }, error: null });
    await her(['baby'], { plan: expecting(DUE.first), meals: { notNow: ['hotFood'], days: [] } });
    await open(<MealsScreen />, mama);
    await press('plates-ai-make');
    expect(invoke.mock.calls[0][1].body.taste.styles).toEqual(['salads', 'smoothies']);
    expect(invoke.mock.calls[0][1].body.taste.proteins).toHaveLength(2);
    expect(words('plates-ai-fallback')).toContain('None of those fit what you leave out.');
    expectNothingSent();
  });

  it('keeps her plates ready when the AI has no more, or it did not work', async () => {
    await her(['perimenopause']);
    invoke.mockResolvedValue({ data: { status: 'limit', scope: 'daily' }, error: null });
    await open(<MealsScreen />, older);
    expect(words('plates-ai-private')).not.toContain('pregnant');
    await press('plates-ai-make');
    expect(words('plates-ai-limit')).toContain('Your plates above are always here.');
    invoke.mockResolvedValue({ data: null, error: new Error('down') });
    await press('plates-ai-make');
    expect(words('plates-ai-fallback')).toContain('Your plates above are ready');
  });
});

describe('the way in, and the same dish everywhere', () => {
  it('is on Today with her other baby rows, or with her moves in perimenopause', async () => {
    await her(['baby'], { plan: expecting(DUE.second) });
    await openHome(mama);
    expect(words('baby-meals')).toBe('Your meals for today Four plates with plenty of iron and calcium.');
    expect(screen.queryByTestId('home-meals')).toBeNull();
    await press('baby-meals');
    expect(router.push).toHaveBeenCalledWith('/meals-for-you');
    await screen.unmount();
    await her(['perimenopause']);
    await openHome(older);
    expect(words('home-meals')).toContain('Four plates with plenty of protein and calcium.');
    expect(screen.queryByTestId('baby-meals')).toBeNull();
    expectNothingSent();
  });

  it('shows her plate first in "What should I eat?" and Foods for today, and tonight', async () => {
    await her(['perimenopause'], { dinner: { table: { ...NEW_TABLE, grownups: 2, kids: 1 } } });
    await open(<MealsScreen />, older);
    const [, lunch, , dinner] = day();
    await screen.unmount();
    await open(<EatScreen />, older);
    expect(words('eat-name')).toBe(dish(lunch).name);
    expect(screen.getByTestId('eat-plates')).toBeTruthy();
    await screen.unmount();
    await open(<FoodsTodayScreen />, older);
    expect(text().indexOf(dish(lunch).name)).toBeGreaterThan(0);
    expect(screen.getByTestId('foods-plates')).toBeTruthy();
    await screen.unmount();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ when: 'tonight' });
    await open(<EatScreen />, older);
    expect(words('dinner-name')).toBe(dish(dinner).name);
  });

  it('takes the place of the three dishes on her help pages', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'baby' });
    await her(['baby'], { plan: expecting(DUE.second) });
    await open(<HelpScreen />, mama);
    expect(screen.getByTestId('help-meals')).toBeTruthy();
    await screen.unmount();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'perimenopause' });
    await her(['perimenopause']);
    await open(<HelpScreen />, older);
    expect(screen.getByTestId('help-meals')).toBeTruthy();
  });

  it('changes nothing for a man, or for a woman without one of these stages', async () => {
    const stage = STAGE_DISHES.map((r) => r.name);
    await her(['energy'], { meals: { notNow: ['meat'], days: [] } });
    await openHome(profile);
    expect(screen.queryByTestId('home-meals')).toBeNull();
    expect(screen.queryByTestId('baby-meals')).toBeNull();
    await screen.unmount();
    for (const who of [man, profile]) {
      for (const page of [<EatScreen key="eat" />, <FoodsTodayScreen key="foods" />]) {
        await open(page, who);
        expect(screen.queryByTestId('eat-plates')).toBeNull();
        expect(screen.queryByTestId('foods-plates')).toBeNull();
        expect(stage.filter((name) => text().includes(name))).toEqual([]);
        await screen.unmount();
      }
      await open(<MealsScreen />, who);
      expect(screen.queryByTestId('plates-title')).toBeNull();
      await screen.unmount();
    }
  });

  it('does not bring a pregnancy back once she has put it away', async () => {
    await her(['baby'], { plan: { kind: 'ended' } as BabyPlan });
    await open(<MealsScreen />, mama);
    expect(screen.queryByTestId('plates-title')).toBeNull();
  });
});

describe('what the phone keeps', () => {
  it('reads only answers it knows, and forgets them with the account', async () => {
    await AsyncStorage.setItem('net-ai/her-meals/v1/user-1', JSON.stringify({ notNow: ['meat', 'nonsense'], days: [{ date: 'soon' }, { date: TODAY, picked: { lunch: 'turkey-chili', brunch: 'x', dinner: 4 }, held: null, seen: { lunch: ['a', 1] } }] }));
    await act(async () => loadHerMeals());
    expect(herMealsStore.get()).toEqual({ userId: 'user-1', notNow: ['meat'], days: [{ date: TODAY, picked: { lunch: 'turkey-chili' }, held: {}, heldFor: '', seen: { lunch: ['a'] }, shopped: [] }] });
    await act(async () => clearHerMeals('user-1', { erase: true }));
    expect(await kept()).toBeNull();
  });
});
