// Women part 2: one kind thing on Today, breathing with the flower, Time for you
// with its bouquet and good things, and the ways in. None of it is ever sent.
// Men see the app they had unless they turn the check-in on.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { FeelGoodDay } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { type KindDay, KIND_THINGS } from '@core/kindness.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { copy } from '@/copy/en-US.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearKind, type KindData, kindStore } from '@/kind/kind.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore } from '@/levels/levelState.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { weekDoneStore } from '@/quests/questState.ts';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { BreatheScreen } from '@/screens/kind/BreatheScreen.tsx';
import { TimeForYouScreen } from '@/screens/kind/TimeForYouScreen.tsx';

import { profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
// The breathing count is for eyes only (the words are said aloud), so hidden parts are found too.
const words = (id: string) => allText(screen.getByTestId(id, { includeHiddenElements: true })).join('').replace(/[\uE000-\uF8FF\u{F0000}-\u{FFFFD}]/gu, '');
const page = () => allText(screen.toJSON()).join(' | ');
const TODAY = '2026-11-30'; // a Monday
const NOTE = 'My sister called just to talk';
const man = { ...profile, sex: 'male' as const };
const REAL_TIMERS = [
  'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
  'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout',
] as const;

const feel = (over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: TODAY, sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${TODAY}T15:00:00.000Z`, ...over });
const did = (date: string, over: Partial<KindDay> = {}): KindDay => ({ date, kind: null, breath: false, note: null, ...over });

function clock(at: string, options: { intervals?: boolean } = {}) {
  jest.useFakeTimers({ now: new Date(at), doNotFake: options.intervals ? [...REAL_TIMERS] : [...REAL_TIMERS, 'setInterval', 'clearInterval'] });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function put(kind: Partial<KindData> = {}, days: FeelGoodDay[] = []) {
  await act(async () => {
    kindStore.set({ userId: 'user-1', days: [], turn: null, shortBreaths: false, ...kind });
    feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: false, days });
  });
}

async function renderHome(who = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }], meals: [], profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await act(async () => {
    levelUpStore.set(null);
    badgeQueueStore.set([]);
    weekDoneStore.set(null);
    momentStore.set(null);
  });
}

async function open(node: ReactElement, who: typeof profile = profile) {
  homeDataStore.set({ server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: [], recentWorkouts: [] }, status: 'ready', loads: 1 });
  await cacheProfile(who);
  await render(node);
  await flush();
}

const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
  await flush();
};

const seconds = async (n: number) => {
  for (let i = 0; i < n; i += 1) await act(async () => jest.advanceTimersByTime(1000));
};

/** Nothing they did, wrote or felt is ever tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/kind|breath|bouquet|good.thing|sister|for.you/i);
}

const saved = async () => JSON.parse((await AsyncStorage.getItem('net-ai/kind/v1/user-1')) ?? 'null') as KindData | null;

beforeEach(async () => {
  jest.clearAllMocks();
  clock('2026-11-30T18:00:00Z'); // 12pm in Chicago
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  appOpenStore.set({ openId: 1, momentShown: false });
  await clearFeelGood('user-1', { erase: true });
  await clearKind('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('One kind thing on Today (Women part 2)', () => {
  it('offers one, another when asked, and a flower once it is done', async () => {
    await renderHome();
    const first = words('kind-title');
    expect(Object.values(copy.kind.things).map((t) => t.title)).toContain(first);
    await press('kind-another');
    const second = words('kind-title');
    expect(second).not.toBe(first);
    await press('kind-did');
    expect(words('kind-done')).toBe('That was for you');
    expect(screen.getByTestId('kind-bouquet').props.accessibilityLabel).toBe('A bouquet with 1 flower');
    const kind = (await saved())?.days[0]?.kind;
    expect(kind && copy.kind.things[kind].title).toBe(second);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    await press('kind-open');
    expect(router.push).toHaveBeenCalledWith('/for-you');
    expectNothingSent();
  });

  it('leads the feed on a hard day, with something good they wrote before, and a breath one tap away', async () => {
    await put({ days: [did('2026-11-24', { note: NOTE })] }, [feel({ calm: 1 })]);
    await renderHome();
    expect(words('kind-back')).toContain(NOTE);
    expect(words('kind-back')).toContain('Nov 24');
    const order = page();
    expect(order.indexOf(NOTE)).toBeLessThan(order.indexOf("Today's quests"));
    const key = (Object.keys(copy.kind.things) as (keyof typeof KIND_THINGS)[]).find((k) => copy.kind.things[k].title === words('kind-title'));
    expect(KIND_THINGS[key!].for as readonly string[]).toContain('calm');
    await press('feel-good-breathe');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/breathe', params: { kind: 'quick' } });
    expectNothingSent();
  });

  it('says nothing about hard days on a good one', async () => {
    await put({ days: [did('2026-11-24', { note: NOTE })] }, [feel()]);
    await renderHome();
    expect(screen.queryByTestId('kind-back')).toBeNull();
    expect(screen.queryByTestId('feel-good-breathe')).toBeNull();
  });

  it('asks for one good thing in the evening', async () => {
    clock('2026-12-01T01:30:00Z'); // 7:30pm in Chicago
    await put({ days: [did(TODAY, { kind: 'song' })] });
    await renderHome();
    expect(words('kind-open')).toBe('Write down one good thing');
  });

  it('is not there for men, or for anyone who turned the check-in off', async () => {
    await renderHome(man);
    expect(screen.queryByTestId('kind-card')).toBeNull();
    await screen.unmount();
    await act(async () => feelGoodStore.set({ userId: 'user-1', on: false, topics: [], asked: false, days: [] }));
    await renderHome();
    expect(screen.queryByTestId('kind-card')).toBeNull();
  });
});

describe('Breathing with the flower (Women part 2)', () => {
  beforeEach(() => clock('2026-11-30T18:00:00Z', { intervals: true }));

  it('starts from the check-in, says each change, and three breaths bring a flower', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ kind: 'quick' });
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await open(<BreatheScreen />);
    expect(useKeepAwake).toHaveBeenCalled();
    expect(words('breathe-word')).toBe('Drop your shoulders');
    expect(page()).toContain('go back to your normal breath');
    await seconds(3);
    expect([words('breathe-word'), words('breathe-count'), words('breathe-round')]).toEqual(['Breathe in', '1', 'Breath 1 of 3']);
    await seconds(4);
    expect([words('breathe-word'), words('breathe-count')]).toEqual(['Breathe out', '1']);
    expect(announce.mock.calls.flat()).toEqual(['Breathe in', 'Breathe out']);
    expect(Haptics.impactAsync).toHaveBeenCalled();
    await seconds(25);
    expect(kindStore.get().days).toEqual([]);
    await seconds(1);
    await flush();
    expect(words('breathe-end')).toBe('Three breaths, all yours');
    expect(screen.getByTestId('breathe-added')).toBeTruthy();
    expect((await saved())?.days).toEqual([did(TODAY, { breath: true })]);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    // Again is fine, and there's still one flower for today.
    await press('breathe-again');
    await seconds(33);
    await flush();
    expect(screen.queryByTestId('breathe-added')).toBeNull();
    expect(kindStore.get().days).toHaveLength(1);
    expectNothingSent();
  });

  it('can stop any time, and three breaths of a longer one already count', async () => {
    await open(<BreatheScreen />);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.getByTestId('breathe-settle').props.accessibilityState.selected).toBe(true);
    await press('breathe-start');
    await seconds(20);
    expect(kindStore.get().days).toEqual([]);
    await seconds(13);
    await flush();
    expect(words('breathe-round')).toBe('Breath 4 of 12');
    expect(kindStore.get().days).toEqual([did(TODAY, { breath: true })]);
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    await press('breathe-stop');
    expect(router.back).toHaveBeenCalled();
  });

  it('has shorter breaths, and remembers them', async () => {
    await open(<BreatheScreen />);
    await press('breathe-short');
    expect((await saved())?.shortBreaths).toBe(true);
    await press('breathe-quick');
    await press('breathe-start');
    await seconds(6);
    expect([words('breathe-word'), words('breathe-count')]).toEqual(['Breathe out', '1']);
    await seconds(4);
    expect(words('breathe-round')).toBe('Breath 2 of 3');
  });

  it('suggests the one before sleep in the evening, and sends them to bed', async () => {
    clock('2026-12-01T04:30:00Z', { intervals: true }); // 10:30pm in Chicago
    await open(<BreatheScreen />);
    expect(screen.getByTestId('breathe-sleep').props.accessibilityState.selected).toBe(true);
    await press('breathe-start');
    await seconds(183);
    await flush();
    expect(words('breathe-end')).toBe("That's enough for today");
    expect(screen.queryByTestId('breathe-again')).toBeNull();
    expect(kindStore.get().days[0]?.date).toBe(TODAY);
  });
});

describe('Time for you (Women part 2)', () => {
  it('starts with a sprig, and a good thing they write makes the first flower', async () => {
    await open(<TimeForYouScreen />);
    expect(words('for-you-bouquet-line')).toBe('A kind thing, a slow breath or a good thing adds a flower.');
    expect(screen.queryByTestId('good-things')).toBeNull();
    expect(screen.queryByTestId('for-you-past')).toBeNull();
    expect(screen.getByTestId('good-thing-save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('good-thing-field'), `  ${NOTE} `);
    await press('good-thing-save');
    expect(words('good-thing')).toBe(NOTE);
    expect(words('for-you-bouquet-line')).toContain('1 flower so far');
    // Changing it starts from what they wrote.
    await press('good-thing-change');
    expect(screen.getByTestId('good-thing-field').props.value).toBe(NOTE);
    await press('good-thing-cancel');
    expect(words('good-thing')).toBe(NOTE);
    expect((await saved())?.days).toEqual([did(TODAY, { note: NOTE })]);
    expectNothingSent();
  });

  it('keeps good things and earlier bouquets, and deletes one only when they are sure', async () => {
    const notes = ['one', 'two', 'three', 'four'].map((note, i) => did(`2026-11-${27 - i}`, { note }));
    await put({ days: notes });
    await open(<TimeForYouScreen />);
    expect(screen.getByTestId('for-you-past')).toBeTruthy();
    expect(screen.queryByTestId('good-thing-2026-11-24')).toBeNull();
    await press('good-things-more');
    expect(words('good-thing-2026-11-24')).toContain('four');
    await press('good-thing-delete-2026-11-27');
    await press('good-thing-keep-2026-11-27');
    expect(kindStore.get().days).toHaveLength(4);
    await press('good-thing-delete-2026-11-27');
    await press('good-thing-sure-2026-11-27');
    expect(screen.queryByTestId('good-thing-2026-11-27')).toBeNull();
    expect((await saved())?.days.map((d) => d.note)).toEqual(['two', 'three', 'four']);
  });

  it('takes a kind thing back, and leads to breathing and to people', async () => {
    await put({ days: [did(TODAY, { kind: 'song' })] });
    await open(<TimeForYouScreen />);
    await press('kind-undo');
    expect(screen.getByTestId('kind-did')).toBeTruthy();
    expect(kindStore.get().days).toEqual([]);
    await press('for-you-breathe');
    await press('for-you-support');
    expect((router.push as jest.Mock).mock.calls.flat()).toEqual(['/breathe', '/support']);
  });

  it('never talks about eating less, points or streaks', async () => {
    await put({ days: [did('2026-11-27', { kind: 'song', note: NOTE })] }, [feel({ mood: 1 })]);
    await open(<TimeForYouScreen />);
    expect(page()).not.toMatch(/calorie|weight|streak|XP|points|\b(left|remaining|goals?|guilt|skipped)\b/i);
  });

  it('is on the Health tab for women, not for men, and on the stress page', async () => {
    await open(<HealthScreen />);
    await press('health-for-you');
    expect(router.push).toHaveBeenLastCalledWith('/for-you');
    await screen.unmount();
    await open(<HealthScreen />, man);
    expect(screen.queryByTestId('health-for-you')).toBeNull();
    await screen.unmount();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ topic: 'calm' });
    await open(<HelpScreen />);
    await press('help-breathe');
    expect(router.push).toHaveBeenLastCalledWith('/breathe');
  });

  it('comes back after the app closes, and is gone with the account', async () => {
    await AsyncStorage.setItem('net-ai/kind/v1/user-1', JSON.stringify({ days: [did('2026-11-27', { note: NOTE }), { date: 'broken' }], turn: 'x', shortBreaths: 1 }));
    await act(async () => kindStore.set({ userId: null, days: [], turn: null, shortBreaths: false }));
    await open(<TimeForYouScreen />);
    expect(words('good-thing-2026-11-27')).toContain(NOTE);
    expect(kindStore.get()).toMatchObject({ turn: null, shortBreaths: false });
    await screen.unmount();
    await clearKind('user-1', { erase: true });
    expect(await saved()).toBeNull();
  });
});
