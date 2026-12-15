// Stage 56: streak freezes you earn and keep. Everyone starts with 1, every 5
// days in a row earns another (up to 3), and a quiet day uses one. The crystals
// sit in the streak tile; a freeze earned gets a toast; a freeze that saved the
// streak gets a full-screen moment on the next open (once, ahead of the open's
// moment); the streak tile opens the freezes sheet.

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
import { clearComeback } from '@/comeback/comeback.ts';
import { clearFreezes, freezeKeyFor } from '@/freezes/freezes.ts';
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
import { FreezeSavedMoment } from '@/screens/freezes/FreezeSavedMoment.tsx';
import { FreezesScreen } from '@/screens/freezes/FreezesScreen.tsx';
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
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|skip(ped)?|guilt|cheat|miss(ed)?|lost|buy|bought)\b/i;
const seen = { milestones: ['first_meal', 'first_protein_hit'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
// Monday 2026-11-30, noon in Chicago.
const TODAY = '2026-11-30';
const day = (n: number) => addDays(TODAY, n);
const KEY = freezeKeyFor('user-1');

const eat = (date: string, protein = 30) =>
  meal({ foodName: `Lunch ${date}`, loggedAt: `${date}T18:00:00.000Z`, proteinGPerServing: protein, proteinGAtLog: protein });
/** Days with a meal, `from` to `to` days from today. */
const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => eat(day(from + i)));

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

const waitForSaved = () => screen.findByTestId('freeze-saved', {}, { timeout: 8000 });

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
  await clearFreezes('user-1', { erase: true });
  await clearFirstWeek('user-1', { erase: true });
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  await clearRecovery('user-1', { erase: true });
});

afterEach(async () => {
  await setReduceMotion(false);
  await act(async () => speakForTests('en'));
  jest.useRealTimers();
});

// Each test renders all of Home, and the toast is waited out in real time: room for a slow CI runner.
jest.setTimeout(20000);

describe('Streak freezes (Stage 56)', () => {
  it('shows the crystals in the streak tile: held ones solid, the next one filling', async () => {
    // 3 days in a row: the starting freeze, and 3 of 5 days toward the next.
    await renderHome([...run(-2, -1), eat(TODAY)]);
    await settle();
    expect(screen.getByTestId('streak').props.accessibilityLabel).toBe('3 days. 1 of 3 streak freezes');
    expect(screen.getAllByTestId('freeze-crystal-full')).toHaveLength(1);
    expect(screen.getAllByTestId('freeze-crystal-next')).toHaveLength(1);
    expect(screen.getAllByTestId('freeze-crystal-empty')).toHaveLength(1);
  });

  it('celebrates a freeze earned on the 5th day in a row, once', async () => {
    await renderHome([...run(-4, -1), eat(TODAY)]);
    expect(await screen.findByTestId('freeze-earned', {}, { timeout: 8000 })).toBeTruthy();
    expect(text()).toContain('Freeze earned, Sam!');
    expect(text()).toContain("5 days in a row. You have 2 of 3, so a quiet day won't break your streak.");
    expect(text()).not.toMatch(BANNED);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 4000));
    });
    expect(screen.queryByTestId('freeze-earned')).toBeNull();
    expect(track).toHaveBeenCalledWith('freeze_earned', { held: 2 });
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').earned).toEqual([TODAY]);
    expect(screen.getAllByTestId('freeze-crystal-full')).toHaveLength(2);
  });

  it('plays the saved moment after a quiet day, ahead of the open, and opens logging', async () => {
    // 5 days in a row (2 held), then yesterday quiet: one used, 1 held.
    await renderHome(run(-6, -2));
    await waitForSaved();
    expect(words('freeze-saved-title')).toBe('Your 5-day streak is safe, Sam!');
    expect(words('freeze-saved-body')).toBe('A freeze covered yesterday. Log a meal today to keep it going.');
    expect(text()).toContain('1 more freeze ready for next time');
    expect(text()).toContain('Freeze used');
    expect(text()).not.toMatch(BANNED);
    // The open's moment waits for it.
    expect(screen.queryByTestId('moment')).toBeNull();
    await fireEvent.press(screen.getByTestId('freeze-saved-log'));
    expect(quickAddStore.get()).toBe(true);
    expect(track).toHaveBeenCalledWith('freeze_saved_shown', { streak: 5, held: 1 });
    expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').saved).toEqual([day(-1)]);
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
  });

  it('plays once per freeze used', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ earned: [], saved: [day(-1)] }));
    await renderHome(run(-6, -2));
    await settle();
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
    expect(screen.getByTestId('streak').props.accessibilityLabel).toBe('5 days. Freeze used. 1 of 3 streak freezes');
  });

  it('says today already counts when a meal came first, and names the day it covered', async () => {
    await renderHome([...run(-6, -2), eat(TODAY)]);
    await waitForSaved();
    expect(words('freeze-saved-body')).toBe('A freeze covered your quiet day, and today already counts.');
    await fireEvent.press(screen.getByTestId('freeze-saved-nice'));
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
  });

  it('names the weekday when the freeze covered the day before yesterday (a log came in from a widget)', async () => {
    // Quiet on Saturday, a meal on Sunday, now Monday.
    await renderHome([...run(-7, -3), eat(day(-1))]);
    await waitForSaved();
    expect(words('freeze-saved-title')).toBe('Your 6-day streak is safe, Sam!');
    expect(words('freeze-saved-body')).toBe('A freeze covered Saturday. Log a meal today to keep it going.');
  });

  it('spends nothing on two quiet days in a row: the streak ends and the freeze is kept', async () => {
    await renderHome([...run(-6, -3), eat(TODAY)]);
    await settle();
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
    expect(screen.getByTestId('streak').props.accessibilityLabel).toBe('1 day. 1 of 3 streak freezes');
  });

  it('opens the freezes sheet from the saved moment', async () => {
    const { router } = jest.requireMock('expo-router') as { router: { push: jest.Mock } };
    await renderHome(run(-6, -2));
    await waitForSaved();
    await fireEvent.press(screen.getByTestId('freeze-saved-held'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/freezes', params: { from: 'saved' } });
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
  });

  it('simply shows the flame lit with Reduce Motion', async () => {
    await setReduceMotion(true);
    await renderHome(run(-6, -2));
    await waitForSaved();
    expect(screen.getByTestId('freeze-flame')).toBeTruthy();
    expect(screen.queryByTestId('freeze-day')).toBeNull();
  });

  it('freezes the flame with the day it covered, then shatters the ice, with full motion', async () => {
    // The moment on its own: all of Home with full motion never settles in a test.
    await setReduceMotion(false);
    const onLog = jest.fn();
    await render(
      <FreezeSavedMoment
        name="Sam"
        streak={7}
        held={0}
        day={day(-2)}
        today={TODAY}
        loggedToday={false}
        onLog={onLog}
        onOpenFreezes={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    expect(words('freeze-day')).toBe('Saturday');
    expect(screen.getByTestId('freeze-ring')).toBeTruthy();
    expect(words('freeze-saved-title')).toBe('Your 7-day streak is safe, Sam!');
    expect(words('freeze-saved-body')).toBe('A freeze covered Saturday. Log a meal today to keep it going.');
    expect(text()).toContain('No freezes for now. 5 days in a row earns the next one.');
    await fireEvent.press(screen.getByTestId('freeze-saved-log'));
    expect(onLog).toHaveBeenCalled();
    await screen.unmount();
  });

  it('speaks Spanish', async () => {
    await act(async () => speakForTests('es'));
    await renderHome(run(-6, -2));
    await waitForSaved();
    expect(words('freeze-saved-title')).toBe('¡Tu racha de 5 días está a salvo, Sam!');
    expect(words('freeze-saved-body')).toBe('Un protector cubrió ayer. Registra una comida hoy para seguir.');
    expect(text()).toContain('1 protector más listo para la próxima');
    await fireEvent.press(screen.getByTestId('freeze-saved-later'));
    expect(screen.queryByTestId('freeze-saved')).toBeNull();
  });
});

describe('The freezes sheet (Stage 56)', () => {
  async function renderSheet(meals: MealRecord[]) {
    await renderHome(meals);
    await settle();
    await screen.unmount();
    await render(<FreezesScreen />);
    await flush();
  }

  it('shows the crystals, the days to the next one, how often freezes saved the streak and how they work', async () => {
    await renderSheet([...run(-8, -2), eat(TODAY)]);
    expect(words('freezes-held')).toBe('You have 1 of 3');
    // 8 days in a row (yesterday covered): 3 of 5 toward the next.
    expect(words('freezes-next')).toBe('2 more days in a row earn your next freeze');
    expect(screen.getAllByTestId('freezes-day-done')).toHaveLength(3);
    expect(screen.getAllByTestId('freezes-day-todo')).toHaveLength(2);
    expect(text()).toContain('A freeze has saved your streak once');
    expect(text()).toContain('Every 5 days in a row earns one.');
    expect(text()).toContain('Hold up to 3. They never expire and are never sold.');
    expect(text()).not.toMatch(/\b(left|remaining|budgets?|goals?|miss(ed)?|guilt)\b/i);
    // Today has a meal: no amber button.
    expect(screen.queryByTestId('freezes-log')).toBeNull();
    expect(track).toHaveBeenCalledWith('freezes_opened', { from: 'home' });
  });

  it('says when all are held, and logs a meal from its one amber button', async () => {
    await renderSheet(run(-12, -1));
    expect(words('freezes-held')).toBe('You have 3 of 3');
    expect(words('freezes-next')).toBe('All 3 held. Your streak is covered.');
    expect(screen.queryByTestId('freezes-meter')).toBeNull();
    await fireEvent.press(screen.getByTestId('freezes-log'));
    expect(quickAddStore.get()).toBe(true);
  });
});
