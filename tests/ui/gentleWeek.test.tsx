// Her gentle week: her moves and her plates on one page. Today and tomorrow are
// the same as on their own pages, a day can turn into rest and the others move
// along, the food is one tidy list, and none of it leaves the phone.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import type { BabyDay, BabyPlan } from '@core/baby.ts';
import { addDays } from '@core/days.ts';
import { dinnerNamed, type DinnerRecord, EMPTY_DINNER, NEW_TABLE, platesFor, thingsFor } from '@core/dinner.ts';
import type { FeelGoodDay, HelpTopic } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { oneList } from '@core/oneList.ts';
import { HOUSE_DISHES } from '@core/recipes.ts';
import type { PlannedDish } from '@core/weekPlan.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearBaby } from '@/baby/baby.ts';
import { badgeQueueStore } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearShoppingList, shoppingStore } from '@/cook/shoppingList.ts';
import { clearPlan, planStore } from '@/cook/weekPlan.ts';
import { resetLanguageForTests } from '@/copy/language.ts';
import { clearCycle } from '@/cycle/cycle.ts';
import { clearDinner, dinnerStore } from '@/dinner/dinner.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { levelUpStore } from '@/levels/levelState.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { clearHerMeals, herMealsStore, type HerMealsData } from '@/meal/herMeals.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { clearMove, loadMove, type MoveData, moveStore } from '@/move/move.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { GentleWeekScreen } from '@/screens/gentleWeek/GentleWeekScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { MealsScreen } from '@/screens/plates/MealsScreen.tsx';
import { WorkoutIdeasScreen } from '@/screens/workout/WorkoutIdeasScreen.tsx';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox, workout } from './fixtures.ts';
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
const yes = (group: 'expecting' | 'born'): Partial<MoveData> => ({ cleared: { group, yes: true } });
const older = { ...profile, birthDate: '1976-03-02' };
const man = { ...profile, sex: 'male' as const };

/** On November 30, 2026: 9, 22 and 32 weeks. */
const DUE = { first: '2027-07-05', second: '2027-03-30', third: '2027-01-25' };
const expecting = (due: string): BabyPlan => ({ kind: 'expecting', due });
const born = (n: number, feeding = true): BabyPlan => ({ kind: 'born', on: addDays(TODAY, -n), feeding });

/** Where she is, how she feels and what she can't face never leave the phone. */
function expectNothingSent() {
  const sent = JSON.stringify([(track as jest.Mock).mock.calls, invoke.mock.calls, rpc.mock.calls]);
  expect(sent).not.toMatch(/pregnan|baby|born|birth|trimester|menopaus|breastfe|headache|nausea|queasy|flash|2027|smell|hotFood|hot food|notNow|leave|iron|choline|folate|gentle|wish/i);
}

let outbox: Outbox;

async function her(topics: HelpTopic[], over: { plan?: BabyPlan; days?: BabyDay[]; feels?: FeelGoodDay[]; meals?: Partial<HerMealsData>; move?: Partial<MoveData>; dinner?: Partial<DinnerRecord>; dishes?: PlannedDish[] } = {}) {
  await clearBaby('user-1', { erase: true });
  await clearHerMeals('user-1', { erase: true });
  await clearMove('user-1', { erase: true });
  if (over.move) await AsyncStorage.setItem('net-ai/move/v1/user-1', JSON.stringify(over.move));
  if (over.plan) await AsyncStorage.setItem('net-ai/baby/v1/user-1', JSON.stringify({ plan: over.plan, days: over.days ?? [] }));
  if (over.meals) await AsyncStorage.setItem('net-ai/her-meals/v1/user-1', JSON.stringify(over.meals));
  await act(async () => {
    feelGoodStore.set({ userId: 'user-1', on: null, topics, asked: true, days: over.feels ?? [] });
    dinnerStore.set({ userId: 'user-1', record: { ...EMPTY_DINNER, ...over.dinner } });
    planStore.set({ userId: 'user-1', dishes: over.dishes ?? [] });
  });
}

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

async function open(node: ReactElement, who: typeof profile, meals: ReturnType<typeof meal>[] = [], workouts: ReturnType<typeof workout>[] = []) {
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts }, status: 'ready', loads: 1 });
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

const name = (i: number) => words(`gentle-day-${i}-name`);
const dinner = (i: number) => words(`gentle-day-${i}-dinner`);
const week = (of: (i: number) => string) => [0, 1, 2, 3, 4, 5, 6].map(of);

describe('Your gentle week', () => {
  it('has seven days with strong ones, softer ones and rest, and says so at the top', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await open(<GentleWeekScreen />, mama);
    expect(week(name)).toEqual(['Strong all over, 20 min', expect.any(String), 'A day to rest', 'Strong all over, 20 min', expect.any(String), 'A day to rest', expect.any(String)]);
    expect(text()).toContain('22 weeks pregnant. 2 strong days, 3 softer ones and 2 to rest, with plates to match.');
    expect(text()).toContain('Nothing here is owed.');
    expect(text()).toContain('not medical advice');
    for (const line of week(dinner)) expect(line).toMatch(/^Dinner: ./);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    // No dinner comes back within three days.
    week(dinner).forEach((d, i, all) => expect(all.slice(Math.max(0, i - 3), i)).not.toContain(d));
    expectNothingSent();
  });

  it('is the very same today and tomorrow as on Moves for you and Meals for you', async () => {
    for (const [who, topics, over] of [
      [mama, ['baby'], { plan: expecting(DUE.third), move: yes('expecting') }],
      [mama, ['baby'], { plan: born(80), move: yes('born') }],
      [older, ['perimenopause'], {}],
    ] as [typeof profile, HelpTopic[], Parameters<typeof her>[1]][]) {
      await her(topics, over);
      await open(<GentleWeekScreen />, who);
      const seen: string[][] = [];
      for (const i of [0, 1]) {
        await press(`gentle-day-${i}`);
        seen.push(day());
        expect(dinner(i)).toBe(`Dinner: ${dish(day()[3]).name}`);
        if (i === 0) expect(words('gentle-moves')).toMatch(/^In it: \w/);
        await press(`gentle-day-${i}`);
      }
      await press('gentle-day-0');
      const moves = words('gentle-moves').replace(/^In it: |\.$/g, '').split(', ');
      const today = name(0);
      await screen.unmount();
      await open(<MealsScreen />, who);
      expect(day()).toEqual(seen[0]);
      await press('plates-when-tomorrow');
      expect(day()).toEqual(seen[1]);
      await screen.unmount();
      await open(<WorkoutIdeasScreen />, who);
      expect(today).toContain(words('moves-name'));
      for (const move of moves) expect(words('moves-workout')).toContain(move);
      await screen.unmount();
    }
  });

  it('says why a day looks the way it does', async () => {
    await her(['perimenopause']);
    await open(<GentleWeekScreen />, older);
    const says: Record<string, string> = { 'Strong all over': 'More protein on these plates', 'A day to rest': 'Quick plates, so the kitchen rests too.' };
    for (let i = 0; i < 7; i++) {
      const kind = Object.keys(says).find((k) => name(i).startsWith(k));
      await press(`gentle-day-${i}`);
      expect([name(i), words('gentle-why')]).toEqual([name(i), expect.stringContaining(kind ? says[kind] : 'A softer day')]);
      expect(text()).not.toMatch(BANNED);
      expect(screen.queryAllByTestId('gentle-open')).toHaveLength(1);
    }
  });

  it('turns a day into rest and back, and the rest of the week moves along', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await open(<GentleWeekScreen />, mama);
    const before = week(name);
    await press('gentle-day-0', 'gentle-rest');
    expect(name(0)).toBe('A day to rest');
    expect(words('gentle-said')).toContain('Rest it is.');
    // The strong day it had is tomorrow now. No day was added for it.
    expect(name(1)).toMatch(/^Strong/);
    expect(week(name).filter((n) => n.startsWith('Strong'))).toHaveLength(2);
    expect(week(name)).not.toEqual(before);
    expect(moveStore.get().wishes).toEqual([{ date: TODAY, wish: 'rest' }]);
    // Her moves page knows, and still has something soft.
    await screen.unmount();
    await open(<WorkoutIdeasScreen />, mama);
    expect(words('moves-rest')).toContain('A day to rest');
    expect(screen.getByTestId('moves-start')).toBeTruthy();
    await screen.unmount();
    await open(<GentleWeekScreen />, mama);
    await press('gentle-day-0', 'gentle-move');
    expect(week(name)).toEqual(before);
    expectNothingSent();
  });

  it('is only soft until her doctor says yes, and asks that first', async () => {
    await her(['baby'], { plan: expecting(DUE.second) });
    await open(<GentleWeekScreen />, mama);
    for (const n of week(name)) expect(n).toMatch(/^(Loosen up, \d+ min|A day to rest)$/);
    expect(text()).toContain('5 soft days and 2 to rest');
    await press('gentle-day-0');
    expect(words('gentle-why')).toBe('A few easy minutes are plenty.');
    await press('gentle-ask');
    expect(router.push).toHaveBeenCalledWith('/workout-ideas');
    await screen.unmount();
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await open(<GentleWeekScreen />, mama);
    expect(screen.queryByTestId('gentle-ask')).toBeNull();
  });

  it('puts a call before anything else on a day with a headache, with nothing to move', async () => {
    await her(['baby'], { plan: expecting(DUE.third), days: [{ date: TODAY, signs: ['headache'] } as BabyDay], move: yes('expecting') });
    await open(<GentleWeekScreen />, mama);
    expect(name(0)).toBe('Rest today');
    expect(text()).toContain('call your doctor or midwife right away');
    await press('gentle-day-0');
    expect(screen.queryByTestId('gentle-move')).toBeNull();
    expect(screen.queryByTestId('gentle-open-moves')).toBeNull();
  });

  it('is all rest in the first week after a birth, and keeps off Today', async () => {
    await her(['baby'], { plan: born(2) });
    await open(<GentleWeekScreen />, mama);
    expect(week(name).slice(0, 4)).toEqual(Array(4).fill('A day to rest'));
    await press('gentle-day-0');
    expect(words('gentle-why')).toBe('The first week is for rest, food and your baby.');
    expect(screen.queryByTestId('gentle-move')).toBeNull();
    await screen.unmount();
    await openHome(mama);
    expect(screen.getByTestId('baby-meals')).toBeTruthy();
    expect(screen.queryByTestId('baby-week-strip')).toBeNull();
  });

  it('goes by what she really did, and never says a day was missed', async () => {
    await her(['perimenopause']);
    // Strength yesterday and a walk today.
    await open(<GentleWeekScreen />, older, [], [workout({ date: '2026-11-29', activity: 'strength', loggedAt: '2026-11-29T16:00:00.000Z' }), workout({ activity: 'walk' })]);
    expect(name(0)).toBe('You moved');
    expect(name(1)).toBe('A day to rest');
    await press('gentle-day-0');
    expect(screen.queryByTestId('gentle-rest')).toBeNull();
    expect(text()).not.toMatch(/missed|behind|catch up|streak/i);
  });

  it('shows no protein numbers with Numbers off', async () => {
    await her(['perimenopause']);
    await act(async () => calmStore.set({ ...calmStore.get(), userId: 'user-1', numbersOff: true }));
    await open(<GentleWeekScreen />, older);
    await press('gentle-day-0');
    expect(words('gentle-days')).not.toMatch(/\d+ ?g\b/);
  });

  it('is not there for a man, or for a woman without one of these stages', async () => {
    await her(['energy']);
    for (const who of [man, profile]) {
      await open(<GentleWeekScreen />, who);
      expect(screen.queryByTestId('gentle-title')).toBeNull();
      await screen.unmount();
    }
    await openHome(profile);
    expect(screen.queryByTestId('home-week-strip')).toBeNull();
    expect(screen.queryByTestId('baby-week-strip')).toBeNull();
  });
});

describe('shopping for her week', () => {
  const listed = () => shoppingStore.get().items;

  it('puts three days on the list as one, and the rest with a word on freezing', async () => {
    await her(['perimenopause']);
    await open(<GentleWeekScreen />, older);
    const seen = week(dinner);
    expect(words('gentle-shop')).toContain('Shop for the next 3 days');
    expect(screen.queryByTestId('gentle-shop-rest')).toBeNull();
    await press('gentle-shop');
    const texts = listed().map((i) => i.text);
    expect(texts.length).toBeGreaterThan(10);
    // Each food is on it one time.
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts.filter((t) => /olive oil$/.test(t)).length).toBeLessThanOrEqual(1);
    expect(new Set(listed().map((i) => i.dish))).toEqual(new Set(['your gentle week']));
    expect(words('gentle-shopped')).toBe(`Added ${texts.length} things to your list. These plates are saved.`);
    // The plates stay, and the button goes to the list now.
    expect(week(dinner)).toEqual(seen);
    await press('gentle-list');
    expect(router.push).toHaveBeenCalledWith('/shopping');
    await press('gentle-shop-rest');
    expect(words('gentle-freeze')).toContain('Freeze any chicken');
    expect(screen.queryByTestId('gentle-shop-rest')).toBeNull();
    expect(new Set(listed().map((i) => i.text)).size).toBe(listed().length);
    expect(week(dinner)).toEqual(seen);
    expect(herMealsStore.get().days).toHaveLength(7);
    expectNothingSent();
    expect(text()).not.toMatch(BANNED);
  });

  it('does not buy the same day twice from Meals for you, and buys only the new dish after a swap', async () => {
    await her(['perimenopause']);
    await open(<MealsScreen />, older);
    await press('plates-when-tomorrow', 'plates-tomorrow-shop');
    const first = listed().length;
    await screen.unmount();
    await open(<GentleWeekScreen />, older);
    await press('gentle-day-1');
    const tomorrow = day().map((k) => dish(k).name);
    await press('gentle-shop');
    const week = listed().filter((i) => i.dish === 'your gentle week');
    expect(listed().length - week.length).toBe(first);
    expect(tomorrow).toEqual(expect.arrayContaining([...new Set(listed().filter((i) => i.dish !== 'your gentle week').map((i) => i.dish))]));
    await press('plate-another-dinner');
    expect(screen.getByTestId('gentle-shop')).toBeTruthy();
    const next = dish(on('dinner'));
    await press('gentle-shop');
    expect(words('gentle-shopped')).toMatch(new RegExp(`^Added [1-${Math.min(9, next.ingredients.length)}]\\d? things? to your list`));
  });

  it('leaves out what she had today, and makes dinner for the table', async () => {
    await her(['perimenopause'], { dinner: { table: { ...NEW_TABLE, grownups: 2, kids: 2 } } });
    await open(<GentleWeekScreen />, older, [meal({ loggedAt: '2026-11-30T14:00:00.000Z' })]);
    await press('gentle-shop');
    const today = herMealsStore.get().days.find((d) => d.date === TODAY)!;
    expect(today.picked.breakfast).toBeUndefined();
    expect(today.picked.dinner).toBeDefined();
    // Every plate of the three days, dinner in the amounts for two grown-ups and two kids, as one list.
    const people = platesFor({ ...NEW_TABLE, grownups: 2, kids: 2 });
    const food = herMealsStore.get().days.flatMap(({ picked }) =>
      MEALS.flatMap((m) => {
        if (!picked[m]) return [];
        const recipe = dish(picked[m]);
        const forTable = m === 'dinner' ? dinnerNamed(recipe.name) : null;
        return forTable ? thingsFor(forTable, people).map((thing) => thing.line) : recipe.ingredients;
      }),
    );
    expect(listed().map((i) => i.text).sort()).toEqual(oneList(food, 'en').sort());
    expect(food).not.toEqual(expect.arrayContaining([...dish(today.picked.dinner!).ingredients]));
  });
});

describe('the way in from Today and her pages', () => {
  it('is a small strip of seven days under her moves', async () => {
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await openHome(mama);
    expect(words('baby-week-strip').replace(/ +/g, ' ')).toBe('Your gentle week Mon Tue Wed Thu Fri Sat Sun');
    expect(screen.getByTestId('baby-week-strip').props.accessibilityLabel).toMatch(/^Your gentle week\. Today: Strong all over\. Tomorrow: /);
    await press('baby-week-strip');
    expect(router.push).toHaveBeenCalledWith('/gentle-week');
    await screen.unmount();
    await her(['perimenopause']);
    await openHome(older);
    expect(screen.getByTestId('home-week-strip')).toBeTruthy();
    expect(screen.queryByTestId('baby-week-strip')).toBeNull();
    expectNothingSent();
  });

  it('is on Meals for you and Moves for you, and today says so on a day of rest', async () => {
    await her(['perimenopause'], { move: { wishes: [{ date: TODAY, wish: 'rest' }] } });
    await open(<MealsScreen />, older);
    await press('plates-week');
    expect(router.push).toHaveBeenCalledWith('/gentle-week');
    expect(words('plates-moves')).toContain('A day to rest. Something soft, if you like.');
    await screen.unmount();
    await open(<WorkoutIdeasScreen />, older);
    expect(screen.getByTestId('moves-week')).toBeTruthy();
  });

  it('keeps only wishes it knows, for today and later, and forgets them with the account', async () => {
    await clearMove('user-1', { erase: true });
    await AsyncStorage.setItem('net-ai/move/v1/user-1', JSON.stringify({ wishes: [{ date: TODAY, wish: 'rest' }, { date: 'soon', wish: 'rest' }, { date: TODAY, wish: 'run' }, null] }));
    await act(async () => loadMove());
    expect(moveStore.get().wishes).toEqual([{ date: TODAY, wish: 'rest' }]);
    await act(async () => clearMove('user-1', { erase: true }));
    expect(await AsyncStorage.getItem('net-ai/move/v1/user-1')).toBeNull();
  });

  it('keeps the days before when a later one changes', async () => {
    await her(['perimenopause']);
    await open(<MealsScreen />, older);
    const today = day();
    await press('plate-another-lunch');
    const swapped = day();
    expect(swapped).not.toEqual(today);
    await screen.unmount();
    await open(<GentleWeekScreen />, older);
    await press('gentle-day-6', 'plate-another-dinner', 'gentle-day-0');
    expect(day()).toEqual(swapped);
  });
});

describe('in Spanish', () => {
  afterEach(() => resetLanguageForTests('auto'));

  it('is all there', async () => {
    resetLanguageForTests('es');
    await her(['baby'], { plan: expecting(DUE.second), move: yes('expecting') });
    await open(<GentleWeekScreen />, mama);
    expect(text()).toContain('Tu semana suave');
    expect(text()).toMatch(/2 días fuertes, 3 más suaves y 2 para descansar, con platos para cada día\./);
    expect(name(2)).toBe('Un día para descansar');
    expect(dinner(0)).toMatch(/^Cena: /);
    await press('gentle-day-0', 'gentle-shop');
    expect(new Set(listed()).size).toBe(1);
    expect(text()).not.toMatch(/\b(quedan?|restantes?|presupuestos?|metas?|saltaste|culpa|trampa)\b/i);
  });
  const listed = () => shoppingStore.get().items.map((i) => i.dish);
});
