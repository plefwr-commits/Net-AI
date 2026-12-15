// Stage 55: welcome back on Home. After 3 whole days with no meal, the flame
// relights in a full-screen welcome (once per comeback, ahead of the open's
// moment), a comeback run card leads the feed, and finishing the run (a meal on
// 3 days inside a week) is celebrated once and worth 50 XP.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { addDays } from '@core/days.ts';
import { newFirstWeek } from '@core/firstWeek.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { clearCalm } from '@/calm/calm.ts';
import { clearCheckins } from '@/checkin/dayCheckin.ts';
import { clearComeback, comebackKeyFor } from '@/comeback/comeback.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { speakForTests } from '@/copy/languageState.ts';
import { clearFeel } from '@/feel/feel.ts';
import { clearFirstWeek } from '@/firstWeek/firstWeek.ts';
import { resetGardenState } from '@/garden/garden.ts';
import { clearGlp1 } from '@/glp1/glp1.ts';
import { resetShieldUpForTests } from '@/glp1/shieldUp.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore, shownNudgeStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore, resetLevelState } from '@/levels/levelState.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { quickAddStore } from '@/navigation/quickAdd.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { weekDoneStore } from '@/quests/questState.ts';
import { resetCelebrationsForTests } from '@/recovery/celebrate.ts';
import { clearRecovery } from '@/recovery/recovery.ts';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => {
  const rpc = jest.fn();
  return { getSupabase: () => ({ rpc }) };
});
jest.mock('@/home/whatFitsApi.ts', () => ({ requestWhatFits: jest.fn() }));
jest.mock('@/profile/profileApi.ts', () => ({ saveProfile: jest.fn(async (_id: string, p: unknown) => p), fetchProfile: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file:///tmp/card.png') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));

const rpc = getSupabase().rpc as unknown as jest.Mock;
// Icons render as glyphs from the icon font; leave them out.
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[^\x20-\x7EÀ-ÿ¡¿]/g, '');
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|skip(ped)?|guilt|cheat|missed|lost)\b/i;
const seen = { milestones: ['first_meal', 'first_protein_hit'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
// Monday 2026-11-30, noon in Chicago.
const TODAY = '2026-11-30';
const day = (n: number) => addDays(TODAY, n);
const KEY = comebackKeyFor('user-1');

const eat = (date: string, protein = 30) =>
  meal({ foodName: `Lunch ${date}`, loggedAt: `${date}T18:00:00.000Z`, proteinGPerServing: protein, proteinGAtLog: protein });
/** Two weeks of logging in a row, ending `lastDay` days from today. */
const history = (lastDay: number) => Array.from({ length: 14 }, (_, i) => eat(day(lastDay - 13 + i)));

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

async function renderHome(meals: MealRecord[]) {
  moreOpenStore.set(true);
  const who = { ...profile, displayName: 'Sam' };
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

const waitForWelcome = () => screen.findByTestId('relight-moment', {}, { timeout: 8000 });

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 600));
  });
}

const NOT_CARDS = ['feed', 'title', 'toggle', 'cards'];
const nowKeys = () =>
  screen
    .queryAllByTestId(/^now-/)
    .map((n) => String(n.props.testID).replace(/^now-/, ''))
    .filter((k) => !NOT_CARDS.includes(k));

beforeEach(async () => {
  jest.clearAllMocks();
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
  quickAddStore.set(false);
  resetLevelState();
  resetBadgeState();
  resetSeasonState();
  resetGardenState();
  resetWaterForTests();
  resetShieldUpForTests();
  resetCelebrationsForTests();
  await clearComeback('user-1', { erase: true });
  await clearFirstWeek('user-1', { erase: true });
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  await clearRecovery('user-1', { erase: true });
});

afterEach(async () => {
  setReduceMotion(false);
  await act(async () => speakForTests('en'));
  jest.useRealTimers();
});

// Each test renders all of Home, and the finish waits out its toast in real time: room for a slow CI runner.
jest.setTimeout(20000);

describe('Welcome back on Home (Stage 55)', () => {
  it('shows nothing for someone who logs every day', async () => {
    await renderHome(history(-1));
    await settle();
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    expect(screen.queryByTestId('comeback-card')).toBeNull();
  });

  it('relights the flame after 3 days away, with what is still theirs, and opens logging', async () => {
    // Logged every day through Thursday; nothing Friday to Sunday.
    await renderHome(history(-4));
    await waitForWelcome();
    expect(words('relight-title')).toBe('Good to see you, Sam!');
    expect(text()).toContain('Your level, badges, cookbook and best streak are all still here.');
    expect(words('relight-kept-best')).toBe('Best streak 14 days');
    expect(screen.getByTestId('relight-kept-level')).toBeTruthy();
    expect(words('relight-run')).toBe('Log a meal on 3 days this week for a comeback run worth +50 XP.');
    expect(text()).not.toMatch(BANNED);
    expect(screen.getByTestId('relight-flame')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('relight-log'));
    expect(quickAddStore.get()).toBe(true);
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    expect(track).toHaveBeenCalledWith('comeback_welcomed', { days_away: 3, logged: false });
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}')).toEqual({ welcomed: [day(-4)], celebrated: [] });
  });

  it('welcomes once per comeback', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ welcomed: [day(-4)], celebrated: [] }));
    await renderHome(history(-4));
    await settle();
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    // The card still leads the feed.
    expect(nowKeys()[0]).toBe('comeback');
  });

  it('plays the welcome ahead of the open moment, which follows when it closes', async () => {
    await renderHome([...history(-4)]);
    await waitForWelcome();
    // A pending milestone waits for it.
    expect(screen.queryByTestId('moment')).toBeNull();
    await fireEvent.press(screen.getByTestId('relight-later'));
    await flush();
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    expect(screen.getByTestId('moment')).toBeTruthy();
  });

  it('leads the feed with the comeback card while away', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ welcomed: [day(-5)], celebrated: [] }));
    await renderHome(history(-5));
    await settle();
    expect(nowKeys()[0]).toBe('comeback');
    expect(words('comeback-title')).toBe('Welcome back, Sam!');
    expect(words('comeback-body')).toBe('Log one meal to light your flame and fill day 1. A meal on 3 days this week is worth +50 XP.');
    expect(screen.getByTestId('comeback-node-1-next')).toBeTruthy();
    expect(screen.getByTestId('comeback-node-3-waiting')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('comeback-log'));
    expect(quickAddStore.get()).toBe(true);
    expect(text()).not.toMatch(BANNED);
  });

  it('fills the run day by day, with the day it ends', async () => {
    // Back yesterday (Sunday) after Monday to Wednesday away, nothing yet today.
    await renderHome([...history(-5), eat(day(-1))]);
    await settle();
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    expect(words('comeback-title')).toBe('Comeback day 2 of 3');
    expect(words('comeback-body')).toBe('2 more days with a meal by Saturday for +50 XP.');
    expect(screen.getByTestId('comeback-node-1-done')).toBeTruthy();
    expect(screen.getByTestId('comeback-node-2-next')).toBeTruthy();
  });

  it('says today counts once today has a meal', async () => {
    await renderHome([...history(-6), eat(day(-2)), eat(TODAY)]);
    await settle();
    expect(words('comeback-title')).toBe('Comeback day 2 of 3');
    expect(words('comeback-body')).toBe('Today counts. See you tomorrow.');
    expect(words('comeback-extra')).toBe('1 more day with a meal by Friday for +50 XP.');
    expect(screen.queryByTestId('comeback-log')).toBeNull();
    expect(screen.getByTestId('comeback-node-3-waiting')).toBeTruthy();
  });

  it('welcomes someone who logged before opening, with day 1 done', async () => {
    await renderHome([...history(-5), eat(TODAY)]);
    await waitForWelcome();
    expect(words('relight-run')).toBe('Day 1 is done. A meal on 2 more days this week is worth +50 XP.');
    await fireEvent.press(screen.getByTestId('relight-go'));
    expect(track).toHaveBeenCalledWith('comeback_welcomed', { days_away: 4, logged: true });
  });

  it('celebrates the finish once, worth 50 XP', async () => {
    await renderHome([...history(-7), eat(day(-3)), eat(day(-1)), eat(TODAY)]);
    expect(await screen.findByTestId('comeback-done', {}, { timeout: 8000 })).toBeTruthy();
    expect(text()).toContain('Comeback complete, Sam!');
    expect(text()).toContain('+50 XP for coming back and keeping at it.');
    expect(words('comeback-title')).toBe('Comeback complete');
    expect(screen.getByTestId('comeback-node-3-done')).toBeTruthy();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 4000));
    });
    expect(screen.queryByTestId('comeback-done')).toBeNull();
    expect(track).toHaveBeenCalledWith('comeback_done');
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').celebrated).toEqual([day(-7)]);
  });

  it('never shows during the first week', async () => {
    await AsyncStorage.setItem('net-ai/first-week/v1/user-1', JSON.stringify(newFirstWeek(day(-5))));
    await renderHome([eat(day(-5))]);
    await settle();
    expect(screen.queryByTestId('relight-moment')).toBeNull();
    expect(screen.queryByTestId('comeback-card')).toBeNull();
  });

  it('simply shows the flame lit with Reduce Motion', async () => {
    setReduceMotion(true);
    await renderHome(history(-4));
    await waitForWelcome();
    expect(screen.getByTestId('relight-flame')).toBeTruthy();
    expect(screen.queryAllByTestId('relight-moment')).toHaveLength(1);
  });

  it('speaks Spanish', async () => {
    await act(async () => speakForTests('es'));
    await renderHome(history(-4));
    await waitForWelcome();
    expect(words('relight-title')).toBe('¡Qué bueno verte, Sam!');
    expect(words('relight-run')).toBe('Registra una comida 3 días esta semana para un reto de regreso que vale +50 XP.');
    await fireEvent.press(screen.getByTestId('relight-later'));
    expect(words('comeback-title')).toBe('¡Qué bueno verte, Sam!');
    expect(text()).toContain('Reto de regreso');
  });
});
