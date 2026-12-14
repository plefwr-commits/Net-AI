// Stage 52: Settings > Siri and Apple Watch. The watch is drawn from today's
// summary and flips through its pages, each phrase taps open to what Siri
// would say right now, the app icon's menu matches what the phone sets, the
// watch's state follows the phone, and numbers off keeps grams off the page.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { copy } from '@/copy/en-US.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { SiriScreen } from '@/screens/settings/SiriScreen.tsx';
import { resetHandledForTests } from '@/siri/handled.ts';
import { currentSummary } from '@/siri/siriSummary.ts';
import * as siriSync from '@/siri/siriSync.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));
jest.mock('@/reminders/index.ts', () => ({ resyncReminders: jest.fn(async () => 0) }));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'America/Chicago' }],
  getLocales: () => [{ languageTag: 'en-US', regionCode: 'US' }],
}));
jest.mock('expo-app-intents', () => ({
  isAvailable: jest.fn(() => true),
  useAppIntents: jest.fn(),
  setEntityCatalogAsync: jest.fn(async () => {}),
  clearPendingInvocationsAsync: jest.fn(async () => {}),
}));
jest.mock('expo-quick-actions', () => ({ initial: undefined, setItems: jest.fn(async () => {}), addListener: jest.fn(() => ({ remove: jest.fn() })) }));

// Thursday 2026-12-10, noon in Chicago.
const NOW = new Date('2026-12-10T18:00:00Z');
const s = copy.siri.settings;
const text = () => allText(screen.toJSON()).join(' | ');

const yogurt = (loggedAt: string): MealRecord =>
  meal({ foodName: 'Greek yogurt bowl', portion: '1 bowl', proteinGPerServing: 26, proteinGAtLog: 26, source: 'recent', loggedAt });

function serve(meals: MealRecord[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-10T17:59:00.000Z'), recentFrom: '2026-11-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
  await AsyncStorage.clear();
  resetHandledForTests();
  resetWaterForTests();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  const server = new SwitchableServer();
  server.online = false;
  setOutboxForTests('user-1', testOutbox(server));
  await clearCalm('user-1', { erase: true });
  await cacheProfile(profile);
  serve([yogurt('2026-12-09T14:00:00.000Z'), yogurt('2026-12-10T14:00:00.000Z')]);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Siri and Apple Watch in Settings', () => {
  it('draws the watch from today and flips through its pages', async () => {
    await render(<SiriScreen />);
    expect(track).toHaveBeenCalledWith('siri_settings_opened', { platform: 'ios' });
    expect(screen.getByTestId('watch-big')).toHaveTextContent('26g');
    expect(text()).toContain('of 112g');
    expect(screen.getByTestId('watch-state')).toHaveTextContent(s.watchNotYet, { exact: false });

    await fireEvent.press(screen.getByTestId('watch-preview'));
    expect(screen.getByTestId('watch-page-usuals')).toBeTruthy();
    expect(text()).toContain('Greek yogurt bowl');
    expect(text()).toContain('1 bowl, +26g protein');

    await fireEvent.press(screen.getByTestId('watch-preview'));
    expect(screen.getByTestId('watch-page-water')).toBeTruthy();
    expect(text()).toMatch(/0 of \d+ glasses/);
    expect(text()).toContain('+1 glass');

    await fireEvent.press(screen.getByTestId('watch-preview'));
    expect(screen.getByTestId('watch-page-today')).toBeTruthy();
    // How to set it up, and one amber button: the Shortcuts app.
    for (const step of s.watchSteps) expect(text()).toContain(step);
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
  });

  it('opens each phrase to what Siri says right now', async () => {
    await setReduceMotion(false);
    await render(<SiriScreen />);
    const summary = currentSummary(NOW.getTime(), 'America/Chicago');
    expect(screen.queryByTestId('says-protein')).toBeNull();

    await fireEvent.press(screen.getByTestId('phrase-protein'));
    expect(screen.getByTestId('says-protein')).toHaveTextContent(summary?.say.today ?? 'missing');
    expect(screen.getByTestId('says-protein')).toHaveTextContent(/^You're at 26 grams of protein\./);

    // One open at a time.
    await fireEvent.press(screen.getByTestId('phrase-usual'));
    expect(screen.queryByTestId('says-protein')).toBeNull();
    expect(screen.getByTestId('says-usual')).toHaveTextContent('Logging Greek yogurt bowl.');

    await fireEvent.press(screen.getByTestId('phrase-water'));
    expect(screen.getByTestId('says-water')).toHaveTextContent(/^Glass 1 of \d+\./);

    await fireEvent.press(screen.getByTestId('phrase-next'));
    expect(screen.getByTestId('says-next')).toHaveTextContent(summary?.say.next ?? 'missing');

    await fireEvent.press(screen.getByTestId('phrase-say'));
    expect(screen.getByTestId('says-say')).toHaveTextContent(s.opens, { exact: false });

    // Tapping it again closes it.
    await fireEvent.press(screen.getByTestId('phrase-say'));
    expect(screen.queryByTestId('says-say')).toBeNull();
    await act(async () => jest.advanceTimersByTime(2000));
  });

  it('shows every phrase Siri knows, and opens the Shortcuts app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<SiriScreen />);
    for (const p of s.phrases) expect(text()).toContain(`"${p.phrase}"`);
    expect(text()).toContain(s.shortcutsTip);
    await fireEvent.press(screen.getByTestId('open-shortcuts'));
    expect(openURL).toHaveBeenCalledWith('shortcuts://');
  });

  it('shows the app icon menu the phone sets', async () => {
    await render(<SiriScreen />);
    expect(screen.getByTestId('quick-usual')).toHaveTextContent(/Log Greek yogurt bowl/);
    expect(screen.getByTestId('quick-log')).toHaveTextContent(/Log food/);
    expect(screen.getByTestId('quick-say')).toHaveTextContent(/Talk to log/);
    expect(screen.getByTestId('quick-water')).toHaveTextContent(/Add a glass of water/);
  });

  it('follows the watch as it is set up and put on the face', async () => {
    let listener: ((state: siriSync.WatchState) => void) | null = null;
    const wrist = {
      setToday: jest.fn(),
      clearToday: jest.fn(),
      watchState: jest.fn(() => ({ ...siriSync.NO_WATCH, supported: true, paired: true })),
      addListener: jest.fn((_event: string, fn: (state: siriSync.WatchState) => void) => {
        listener = fn;
        return { remove: jest.fn() };
      }),
    };
    jest.spyOn(siriSync, 'netWrist').mockReturnValue(wrist);
    jest.spyOn(siriSync, 'watchState').mockImplementation(() => wrist.watchState());
    await render(<SiriScreen />);
    expect(screen.getByTestId('watch-state')).toHaveTextContent(s.watchNotYet, { exact: false });
    expect(screen.queryByTestId('watch-face-chip')).toBeNull();
    await act(async () => listener?.({ supported: true, paired: true, installed: true, reachable: true, complication: true }));
    expect(screen.getByTestId('watch-state')).toHaveTextContent(s.watchLive, { exact: false });
    expect(screen.getByTestId('watch-face-chip')).toHaveTextContent(s.onFace, { exact: false });
  });

  it('keeps grams off the page with numbers off', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await render(<SiriScreen />);
    expect(screen.getByTestId('siri-numbers-off')).toHaveTextContent(s.numbersOffNote, { exact: false });
    expect(screen.getByTestId('watch-big')).toHaveTextContent('1');
    await fireEvent.press(screen.getByTestId('phrase-protein'));
    expect(screen.getByTestId('says-protein')).toHaveTextContent(/^1 meal and 0 plants so far today\./);
    await fireEvent.press(screen.getByTestId('watch-preview'));
    const page = allText(screen.toJSON()).filter((t) => !t.includes(s.numbersOffNote));
    expect(page.join(' ')).not.toMatch(/\bgrams\b|\d+ ?g\b/);
  });

  it('waits for Home before drawing the watch', async () => {
    homeDataStore.set({ server: null, status: 'loading', loads: 0 });
    await render(<SiriScreen />);
    expect(screen.getByTestId('watch-not-yet')).toHaveTextContent(s.notYet, { exact: false });
    await fireEvent.press(screen.getByTestId('phrase-protein'));
    expect(screen.getByTestId('says-protein')).toHaveTextContent(s.notYet, { exact: false });
  });

  it('shows only the app icon part on Android, and only a note on the web', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const view = await render(<SiriScreen />);
    expect(screen.getByTestId('siri-android-note')).toBeTruthy();
    expect(screen.queryByTestId('siri-watch')).toBeNull();
    expect(screen.queryByTestId('siri-phrases')).toBeNull();
    expect(screen.getByTestId('siri-quick')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);
    await view.unmount();

    jest.replaceProperty(Platform, 'OS', 'web');
    await render(<SiriScreen />);
    expect(screen.getByTestId('siri-phone-only')).toHaveTextContent(s.phoneOnly, { exact: false });
    expect(screen.queryByTestId('siri-quick')).toBeNull();
  });
});
