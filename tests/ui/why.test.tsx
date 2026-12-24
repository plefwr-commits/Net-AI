// Why do I feel like this?: what felt low today, what may be behind it with her
// own days next to it, and one small thing to do. She has the last word on each
// clue. It is made on the phone: nothing is sent and nothing is counted, and a
// man's app doesn't change.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

import { addDays } from '@core/days.ts';
import { FEEL_GOOD_DIMS, type FeelGoodDay } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { CLUES, type WhyVote } from '@core/why.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { babyStore, clearBaby } from '@/baby/baby.ts';
import { copy } from '@/copy/en-US.ts';
import { whyCopyEs } from '@/copy/es/whyCopy.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { whyCopy } from '@/copy/whyCopy.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeelGood, feelGoodStore, type FeelGoodData } from '@/feelGood/feelGood.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearKind, kindStore } from '@/kind/kind.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { clearChanges } from '@/perimenopause/perimenopause.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { FoodsTodayScreen } from '@/screens/feelGood/FoodsTodayScreen.tsx';
import { HelpScreen } from '@/screens/feelGood/HelpScreen.tsx';
import { WhyButton } from '@/screens/why/WhyLink.tsx';
import { WhyScreen } from '@/screens/why/WhyScreen.tsx';
import { clearWhy, whyStore } from '@/why/why.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase.ts', () => ({ getSupabase: () => ({ rpc: mockRpc }) }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const TODAY = '2026-11-30';
const KEY = 'net-ai/why/v1/user-1';
const back = (n: number) => addDays(TODAY, -n);
const man = { ...profile, sex: 'male' as const };
const pregnant = { ...profile, goal: 'maintain' as const, pregnantOrBreastfeeding: true };
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
/** Rough nights every third day, tired after most of them. */
const tiredAfter = Array.from({ length: 24 }, (_, i) => feel(i + 1, { sleep: i % 3 === 0 ? 2 : 4, energy: i % 3 === 0 && i !== 3 ? 2 : 4 }));
const roughNight = feel(0, { sleep: 2, energy: 1 });
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const words = (id: string) => allText(screen.getByTestId(id)).join(' ').replace(/\u00a0/g, ' ');
const clues = () => screen.queryAllByTestId(/^why-clue-/).map((n) => String(n.props.testID).replace('why-clue-', ''));
const checked = (id: string) => (screen.getByTestId(id).props.accessibilityState as { checked?: boolean }).checked;
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skipp?ed|guilt|cheat|cures?|treats|calories?|weight|lbs?|kg|anemi[ac]|deficien\w+|disorder|depression|diagnos\w+|causes|fault of)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function put(days: FeelGoodDay[], over: Partial<FeelGoodData> = {}) {
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days, ...over }));
}

async function open(ui: ReactElement = <WhyScreen />, who: typeof profile = profile) {
  await cacheProfile(who);
  const view = await render(ui);
  await flush();
  return view;
}

async function press(...ids: string[]) {
  for (const id of ids) await fireEvent.press(screen.getByTestId(id));
  await flush();
}

const stored = async (): Promise<WhyVote[]> => (JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{"votes":[]}') as { votes: WhyVote[] }).votes;

beforeEach(async () => {
  // Noon in Chicago.
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z'), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout'] });
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: emptyServerSnapshot('2026-11-30T17:59:00.000Z'), status: 'ready', loads: 1 });
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  jest.clearAllMocks();
});

afterEach(async () => {
  // Whatever she says on this page, nothing is sent or counted.
  expect(track).not.toHaveBeenCalled();
  expect(mockRpc).not.toHaveBeenCalled();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  speakForTests('en');
  jest.useRealTimers();
  for (const clear of [clearFeelGood, clearCycle, clearBaby, clearChanges, clearKind, clearWhy]) await clear('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('why do I feel like this?', () => {
  it('starts from what was lowest, says what may be behind it, and shows her own days next to it', async () => {
    await put([roughNight, ...tiredAfter]);
    await open();
    expect(words('why-title')).toContain('Why do I feel like this?');
    expect(checked('why-off-energy')).toBe(true);
    expect(clues()).toEqual(['night']);
    expect(words('why-own')).toBe('From your own days How often your energy was low Days like this 7 of 8 Other days 0 of 16');
    expect(screen.queryByTestId('why-learning')).toBeNull();
    expect(words('why-small-title')).toBe('Lie down for ten minutes');
    expect(words('why-doctor')).toContain('You have been tired most days for two weeks or more.');
    expect(text()).toContain('This is a place to start, not medical advice.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('asks how today is going first, then answers', async () => {
    await put([]);
    await open();
    expect(text()).toContain('First, how is today going?');
    expect(clues()).toEqual([]);
    for (const id of ['sleep-1', 'energy-2', 'mood-3', 'calm-3', 'gut-3', 'craving-none']) await fireEvent.press(screen.getByTestId(`feel-good-${id}`));
    await flush();
    expect(screen.queryByTestId('why-ask')).toBeNull();
    // The same as the check-in anywhere else: that there was one, never an answer.
    expect((track as jest.Mock).mock.calls).toEqual([['feel_checked', { slot: 'afternoon' }]]);
    (track as jest.Mock).mockClear();
    expect(checked('why-off-sleep')).toBe(true);
    await press('why-off-energy');
    expect(clues()).toEqual(['night']);
    expect(words('why-learning')).toBe('After 10 check-ins, this page also looks at what your own days say. You have 1 so far.');
  });

  it('gives her the last word: not this time puts a clue away, and it can come back', async () => {
    await put([feel(0, { sleep: 2, energy: 1, calm: 2 })]);
    await open();
    expect(clues()).toEqual(['night', 'stress']);
    await press('why-no-night');
    expect(clues()).toEqual(['stress']);
    expect(words('why-small-title')).toBe('Three slow breaths');
    expect(await stored()).toEqual([{ date: TODAY, dim: 'energy', clue: 'night', yes: false }]);
    await press('why-no-stress');
    expect(words('why-none')).toContain('None of those, then');
    await press('why-bring-back');
    expect(clues()).toEqual(['night', 'stress']);
    expect(await stored()).toEqual([]);
  });

  it('follows the one that sounds right, and takes it back with a second tap', async () => {
    await put([feel(0, { sleep: 2, energy: 1, calm: 2 })]);
    await open();
    await press('why-yes-stress');
    expect(checked('why-yes-stress')).toBe(true);
    expect(screen.queryByTestId('why-no-stress')).toBeNull();
    await press('why-breathe');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/breathe', params: { kind: 'quick' } });
    await press('why-yes-stress');
    expect(checked('why-yes-stress')).toBe(false);
    expect(await stored()).toEqual([]);
  });

  it('adds a flower for the small thing, and takes it back', async () => {
    await put([roughNight]);
    await open();
    await press('why-did');
    expect(kindStore.get().days).toMatchObject([{ date: TODAY, kind: 'lieDown' }]);
    expect(words('why-small-done')).toContain(copy.kind.doneTitle);
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    await press('why-undo');
    expect(screen.getByTestId('why-did')).toBeTruthy();
  });

  it('says what it often is when nothing stands out, and offers her cycle as one more thing to look at', async () => {
    await put([feel(0, { energy: 2 })]);
    await open();
    expect(words('why-none')).toBe('Nothing stands out You did nothing wrong. It is often a mix: sleep, stress, food and water.');
    await press('why-cycle');
    expect(router.push).toHaveBeenCalledWith('/cycle');
    await act(async () => cycleStore.set({ ...cycleStore.get(), userId: 'user-1', on: true, starts: [back(12)] }));
    expect(screen.queryByTestId('why-cycle')).toBeNull();
  });

  it('waits to be told what is off on a good day, and opens on what a page of help is about', async () => {
    await put([feel(0)]);
    const view = await open();
    expect(text()).toContain('You said today feels fine.');
    expect(screen.queryByTestId('why-clues')).toBeNull();
    expect(FEEL_GOOD_DIMS.map((d) => checked(`why-off-${d}`))).toEqual([false, false, false, false, false]);
    await view.unmount();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ feel: 'calm' });
    await open();
    expect(checked('why-off-calm')).toBe(true);
    expect(screen.getByTestId('why-none')).toBeTruthy();
  });

  it('puts people to talk to first after several heavy days, and a call first for a sign that needs one', async () => {
    await put([0, 1, 2, 4].map((n) => feel(n, { mood: 2 })));
    const view = await open();
    expect(screen.getAllByTestId('why-support')).toHaveLength(1);
    await press('why-support');
    expect(router.push).toHaveBeenCalledWith('/support');
    await view.unmount();
    await put([feel(0, { mood: 2 })], { topics: ['baby'] });
    await act(async () => babyStore.set({ userId: 'user-1', plan: { kind: 'expecting', due: addDays(TODAY, 60) }, days: [{ date: TODAY, signs: ['headache'] }] } as never));
    await open(<WhyScreen />, pregnant);
    expect(text()).toContain(copy.baby.callLine);
    expect(clues()).toEqual(['third']);
    expect(words('why-doctor')).toContain('it is not your fault, and it can be treated');
    expect(screen.getByTestId('why-baby')).toBeTruthy();
    expect(screen.queryByTestId('why-cycle')).toBeNull();
    expect(text()).not.toMatch(BANNED);
  });

  it('writes a question for Coach, and sends nothing', async () => {
    await put([roughNight]);
    await open();
    await press('why-coach');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/coach', params: { ask: 'energy' } });
  });

  it('is one tap away on a rough day, and out of the way on a good one', async () => {
    const view = await render(<WhyButton day={roughNight} testID="way" />);
    await fireEvent.press(screen.getByTestId('way'));
    expect(router.push).toHaveBeenCalledWith('/why');
    await view.rerender(<WhyButton day={feel(0)} testID="way" />);
    expect(screen.queryByTestId('way')).toBeNull();
    await view.unmount();
    await put([roughNight]);
    const foods = await open(<FoodsTodayScreen />);
    expect(screen.getByTestId('foods-why')).toBeTruthy();
    await foods.unmount();
    for (const topic of ['energy', 'calm']) {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ topic });
      const page = await open(<HelpScreen />);
      await press('help-why');
      expect(router.push).toHaveBeenCalledWith({ pathname: '/why', params: { feel: topic } });
      await page.unmount();
      // A man who never turned the check-in on sees the page as it was.
      const his = await open(<HelpScreen />, man);
      expect(screen.queryByTestId('help-why')).toBeNull();
      await his.unmount();
    }
  });

  it('works for a man who turned the check-in on, without a word about cycles or babies', async () => {
    await put([feel(0, { mood: 2 })], { on: true });
    await open(<WhyScreen />, man);
    expect(screen.getByTestId('why-none')).toBeTruthy();
    expect(text()).not.toMatch(/cycle|period|month|baby|pregnan/i);
  });

  it('reads the same in Spanish', async () => {
    speakForTests('es');
    await put([roughNight, ...tiredAfter]);
    await open();
    expect(words('why-title')).toContain('¿Por qué me siento así?');
    expect(words('why-own')).toBe('Según tus propios días Qué tan seguido tuviste poca energía Días como hoy 7 de 8 Otros días 0 de 16');
    expect(text()).not.toMatch(/\b(te quedan?|restantes?|metas?|comer menos|saltaste|culpa|trampa|cura|anemia|depresi[oó]n)\b/i);
  });

  it('goes with the account, and stays for the next sign-in otherwise', async () => {
    await put([roughNight]);
    await open();
    await press('why-no-night');
    await act(async () => clearWhy('user-1', { erase: false }));
    expect(whyStore.get().votes).toEqual([]);
    expect(await stored()).toHaveLength(1);
    await act(async () => clearWhy('user-1', { erase: true }));
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });
});

describe('the words', () => {
  it('has a name and a line for every clue, in both languages', () => {
    for (const c of [whyCopy, whyCopyEs]) {
      expect(Object.keys(c.clues).sort()).toEqual([...CLUES].sort());
      const lines = Object.values(c.clues).map((x) => x.line);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  it('never names a condition, never promises, and says may and often instead of because', () => {
    const all = (x: unknown): string[] => (typeof x === 'string' ? [x] : typeof x === 'function' ? [String((x as (...a: number[]) => string)(3, 7))] : x && typeof x === 'object' ? Object.values(x).flatMap(all) : []);
    for (const line of all(whyCopy)) expect(line).not.toMatch(/anemi|deficien|disorder|depress|syndrome|PMDD|because of|caused by|will fix|will help/i);
    for (const line of all(whyCopyEs)) expect(line).not.toMatch(/anemia|deficien|trastorno|depresi|s[ií]ndrome|por culpa de|va a (?:curar|arreglar)/i);
  });
});
