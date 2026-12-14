// Stage 52: what Siri, the Apple Watch and the app icon ask the app to do. A
// usual logs exactly like the usuals row (once, however often the request
// arrives), a glass of water goes on the Health card, and screens open. The
// summary Siri reads and the watch draws follows numbers off.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import * as AppIntents from 'expo-app-intents';
import { router, usePathname } from 'expo-router';

import { emptyServerSnapshot, type LocalOp } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { resetWaterForTests, waterStore } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { getOutbox, setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, profileStore } from '@/profile/profile.ts';
import { appliedWatchIds, clearSiriRequests, resetHandledForTests } from '@/siri/handled.ts';
import { handleInvocation, type Invocation, MAX_AGE_MS } from '@/siri/intents.ts';
import { quickActionInvocation, SiriBridge } from '@/siri/SiriBridge.tsx';
import { currentSummary } from '@/siri/siriSummary.ts';
import { quickItems } from '@/siri/siriSync.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({ resyncReminders: jest.fn(async () => 0) }));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'America/Chicago' }],
  getLocales: () => [{ languageTag: 'en-US', regionCode: 'US' }],
}));
jest.mock('expo-app-intents', () => ({
  isAvailable: jest.fn(() => true),
  useAppIntents: jest.fn(),
  getPendingInvocationsAsync: jest.fn(async () => []),
  removePendingInvocationAsync: jest.fn(async () => {}),
  clearPendingInvocationsAsync: jest.fn(async () => {}),
  setEntityCatalogAsync: jest.fn(async () => {}),
  donateIntentAsync: jest.fn(async () => 'd1'),
  deleteDonationsAsync: jest.fn(async () => []),
}));
jest.mock('expo-quick-actions', () => ({
  initial: undefined,
  setItems: jest.fn(async () => {}),
  addListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Thursday 2026-12-10, noon in Chicago (UTC-6 in December).
const NOW = new Date('2026-12-10T18:00:00Z');
const SIRI_ID = 'A1B2C3D4-0000-4000-8000-00000000AAAA';
const WATCH_TAP = 'b1b2c3d4-0000-4000-8000-00000000bbbb';

const yogurt = (loggedAt: string): MealRecord =>
  meal({ foodName: 'Greek yogurt bowl', portion: '1 bowl', proteinGPerServing: 26, proteinGAtLog: 26, source: 'recent', loggedAt });
const YOGURT = 'greek yogurt bowl|1 bowl';

let server: SwitchableServer;

function serve(meals: MealRecord[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-10T17:59:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

const inserts = () =>
  (getOutbox()?.ops() ?? []).filter((op): op is Extract<LocalOp, { kind: 'meal_insert' }> => op.kind === 'meal_insert').map((op) => op.meal);

const ask = (name: string, params: Record<string, unknown>, over: Partial<Invocation> = {}): Invocation => ({
  id: SIRI_ID,
  name,
  params,
  createdAt: NOW.getTime() - 60_000,
  ...over,
});

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
  await AsyncStorage.clear();
  resetHandledForTests();
  resetWaterForTests();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  server = new SwitchableServer();
  // Offline, so what was logged stays in the outbox where the test can see it.
  server.online = false;
  setOutboxForTests('user-1', testOutbox(server));
  await clearCalm('user-1', { erase: true });
  await cacheProfile(profile);
  serve([yogurt('2026-12-08T14:00:00.000Z'), yogurt('2026-12-09T14:00:00.000Z')]);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('a usual from Siri', () => {
  it('logs it once, at the time it was asked, and lands on Today', async () => {
    const outcome = await handleInvocation(ask('logUsual', { usual: YOGURT }));
    expect(outcome).toEqual({ kind: 'done', go: '/home' });
    const logged = inserts();
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({
      id: SIRI_ID.toLowerCase(),
      foodName: 'Greek yogurt bowl',
      portion: '1 bowl',
      proteinGPerServing: 26,
      source: 'recent',
      loggedAt: new Date(NOW.getTime() - 60_000).toISOString(),
    });
    expect(track).toHaveBeenCalledWith('shortcut_used', { action: 'log_usual', from: 'siri' });

    // The system hands the same request over again: nothing new.
    expect(await handleInvocation(ask('logUsual', { usual: YOGURT }))).toEqual({ kind: 'drop' });
    expect(inserts()).toHaveLength(1);
  });

  it('finds it already logged even when the app stopped before noting it', async () => {
    await handleInvocation(ask('logUsual', { usual: YOGURT }));
    await clearSiriRequests({ erase: true });
    resetHandledForTests();
    expect(await handleInvocation(ask('logUsual', { usual: YOGURT }))).toEqual({ kind: 'done', go: '/home' });
    expect(inserts()).toHaveLength(1);
  });

  it('puts a request from before 2am on the day it was asked', async () => {
    // 1:30am on Dec 10 in Chicago is still Dec 9's app day.
    const late = Date.parse('2026-12-10T07:30:00Z');
    await handleInvocation(ask('logUsual', { usual: YOGURT }, { createdAt: late }));
    expect(inserts()[0].loggedAt).toBe(new Date(late).toISOString());
  });

  it('lets go of a usual that is gone, and of a request days old', async () => {
    expect(await handleInvocation(ask('logUsual', { usual: 'tacos|2 tacos' }))).toEqual({ kind: 'drop' });
    expect(await handleInvocation(ask('logUsual', { usual: YOGURT }, { id: 'old-1', createdAt: NOW.getTime() - MAX_AGE_MS - 1 }))).toEqual({
      kind: 'drop',
    });
    expect(inserts()).toHaveLength(0);
  });

  it('waits while signed out, then logs once someone is in', async () => {
    sessionStore.set({ status: 'ready', userId: null, isGuest: false });
    expect(await handleInvocation(ask('logUsual', { usual: YOGURT }))).toEqual({ kind: 'keep' });
    sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
    expect(await handleInvocation(ask('logUsual', { usual: YOGURT }))).toMatchObject({ kind: 'done' });
    expect(inserts()).toHaveLength(1);
  });
});

describe('the watch', () => {
  it('logs a tap once even when it arrives twice, and tells the watch it is in', async () => {
    const first = await handleInvocation(ask('logUsual', { usual: YOGURT, from: 'watch', wid: WATCH_TAP }, { id: 'X-1' }));
    // From the watch nothing opens on the phone.
    expect(first).toEqual({ kind: 'done' });
    const again = await handleInvocation(ask('logUsual', { usual: YOGURT, from: 'watch', wid: WATCH_TAP }, { id: 'X-2' }));
    expect(again).toEqual({ kind: 'drop' });
    expect(inserts()).toHaveLength(1);
    expect(inserts()[0].id).toBe(WATCH_TAP);
    expect(appliedWatchIds()).toEqual([WATCH_TAP]);
    expect(inserts()[0].loggedAt).toBe(new Date(NOW.getTime() - 60_000).toISOString());
    expect(currentSummary(NOW.getTime())?.applied).toEqual([WATCH_TAP]);
  });

  it('logs a tap at the time it was tapped, even when it arrives later', async () => {
    const tapped = NOW.getTime() - 45 * 60_000;
    await handleInvocation(ask('logUsual', { usual: YOGURT, from: 'watch', wid: WATCH_TAP, at: tapped }));
    expect(inserts()[0].loggedAt).toBe(new Date(tapped).toISOString());
  });

  it('adds a glass of water', async () => {
    const outcome = await handleInvocation(ask('addWater', { from: 'watch', wid: 'w-water-1' }));
    expect(outcome).toEqual({ kind: 'done' });
    expect(waterStore.get()).toEqual({ date: '2026-12-10', glasses: 1 });
    expect(await AsyncStorage.getItem('net-ai/water/v1/user-1/2026-12-10')).toBe('1');
    expect(track).toHaveBeenCalledWith('shortcut_used', { action: 'water', from: 'watch' });
  });
});

describe('screens', () => {
  it('opens Talk to log, the check-in and the report', async () => {
    expect(await handleInvocation(ask('open', { to: 'say' }, { id: 'o1' }))).toEqual({ kind: 'done', go: '/say' });
    expect(await handleInvocation(ask('open', { to: 'checkin' }, { id: 'o2' }))).toEqual({ kind: 'done', go: '/checkin' });
    expect(await handleInvocation(ask('open', { to: 'report' }, { id: 'o3' }))).toEqual({ kind: 'done', go: '/report' });
    expect(await handleInvocation(ask('open', { to: 'settings/../evil' }, { id: 'o4' }))).toEqual({ kind: 'drop' });
  });

  it('keeps a request this build does not know, for a while', async () => {
    expect(await handleInvocation(ask('futureThing', {}, { id: 'f1' }))).toEqual({ kind: 'keep' });
  });
});

describe('the app icon', () => {
  it('offers the top usual, logging, talking and water', () => {
    const summary = currentSummary(NOW.getTime());
    const items = quickItems(summary);
    expect(items.map((i) => i.title)).toEqual(['Log Greek yogurt bowl', 'Log food', 'Talk to log', 'Add a glass of water']);
    expect(items[0].params).toEqual({ usual: YOGURT });
    expect(quickItems(null)[0].title).toBe('My report');
  });

  it('turns a quick action into a request', () => {
    const [usual, log, , water] = quickItems(currentSummary(NOW.getTime()));
    expect(quickActionInvocation(usual)).toMatchObject({ name: 'logUsual', params: { usual: YOGURT, from: 'icon' } });
    expect(quickActionInvocation(log)).toMatchObject({ name: 'open', params: { to: 'log', from: 'icon' } });
    expect(quickActionInvocation(water)).toMatchObject({ name: 'addWater', params: { water: true, from: 'icon' } });
    expect(quickActionInvocation({ id: 'x', title: 'x' })).toBeNull();
  });

  it('opens Health after adding water from the icon', async () => {
    const [, , , water] = quickItems(currentSummary(NOW.getTime()));
    const inv = quickActionInvocation(water, NOW.getTime());
    expect(inv && (await handleInvocation(inv))).toEqual({ kind: 'done', go: '/health' });
  });
});

describe('the summary', () => {
  it('says the day in grams, or in meals with numbers off', async () => {
    serve([yogurt('2026-12-09T14:00:00.000Z'), yogurt('2026-12-10T14:00:00.000Z')]);
    expect(currentSummary(NOW.getTime())?.say.today).toMatch(/^You're at 26 grams of protein\./);
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    const calm = currentSummary(NOW.getTime());
    expect(calm?.say.today).toMatch(/^1 meal and 0 plants so far today\./);
    expect(JSON.stringify(calm)).not.toMatch(/grams|\d+g\b/);
  });

  it('has nothing to say before the profile is in', () => {
    profileStore.set(null);
    expect(currentSummary(NOW.getTime())).toBeNull();
  });
});

describe('the bridge', () => {
  it('waits for the start screen, then carries out what is queued and opens Today', async () => {
    const handlerOf = () => (AppIntents.useAppIntents as jest.Mock).mock.calls.at(-1)?.[0] as (p: Invocation[]) => Promise<void>;
    bootStore.set({ ready: true, hasProfile: true });
    (usePathname as jest.Mock).mockReturnValue('/');
    const view = await render(<SiriBridge />);
    expect(AppIntents.useAppIntents).not.toHaveBeenCalled();
    (usePathname as jest.Mock).mockReturnValue('/home');
    await view.rerender(<SiriBridge />);
    expect(AppIntents.useAppIntents).toHaveBeenCalled();
    await act(async () => handlerOf()([ask('logUsual', { usual: YOGURT })]));
    expect(AppIntents.removePendingInvocationAsync).toHaveBeenCalledWith(SIRI_ID);
    expect(router.navigate).toHaveBeenCalledWith('/home');
    expect(inserts()).toHaveLength(1);
  });

  it('leaves a request queued when it cannot run yet', async () => {
    const handlerOf = () => (AppIntents.useAppIntents as jest.Mock).mock.calls.at(-1)?.[0] as (p: Invocation[]) => Promise<void>;
    bootStore.set({ ready: true, hasProfile: true });
    (usePathname as jest.Mock).mockReturnValue('/home');
    await render(<SiriBridge />);
    await act(async () => handlerOf()([ask('futureThing', {}, { id: 'later-1' })]));
    expect(AppIntents.removePendingInvocationAsync).not.toHaveBeenCalled();
  });
});
