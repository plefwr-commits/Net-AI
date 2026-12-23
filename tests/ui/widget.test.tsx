// Stage 37: the home screen widget's sync and its preview in Settings.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import { createWidget } from 'expo-widgets';
import { Platform } from 'react-native';

import { appDayRange } from '@core/days.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { copy } from '@/copy/en-US.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { logMeal } from '@/meals/mealActions.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile, profileStore } from '@/profile/profile.ts';
import { WidgetCard } from '@/screens/settings/WidgetCard.tsx';
import { pickLook, resetAppLookForTests } from '@/theme/appLook.ts';
import { resetWidgetSyncForTests, startWidgetSync, syncWidget } from '@/widget/syncWidget.native.ts';
import { WIDGET_LINKS, WIDGET_NAME, type WidgetProps, widgetStart } from '@/widget/widgetShape.ts';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText } from './helpers.ts';

jest.mock('expo-widgets', () => ({ createWidget: jest.fn() }));
jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const make = createWidget as jest.Mock;
const handle = { updateTimeline: jest.fn(), updateSnapshot: jest.fn() };
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|skipp?ed|ate less|eating less|guilt.?free|cheat|bad food)\b/i;
// Tuesday 2026-12-08, noon in Chicago.
const NOW = Date.parse('2026-12-08T18:00:00Z');
const NEXT_2AM = appDayRange('2026-12-08', 'America/Chicago').end.getTime();

type Entry = { date: Date; props: WidgetProps };
const lastTimeline = (): Entry[] => handle.updateTimeline.mock.calls.at(-1)?.[0] as Entry[];

async function settle(ms = 0) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

function seed(proteinG: number) {
  homeDataStore.set({
    server: {
      ...emptyServerSnapshot('2026-12-08T17:00:00.000Z'),
      recentFrom: '2026-11-01T18:00:00.000Z',
      recentMeals: [
        meal({ foodName: 'Greek yogurt', proteinGPerServing: proteinG, proteinGAtLog: proteinG, loggedAt: '2026-12-08T15:00:00.000Z' }),
        meal({ foodName: 'Eggs', proteinGPerServing: 20, proteinGAtLog: 20, loggedAt: '2026-12-07T15:00:00.000Z' }),
      ],
    },
    status: 'ready',
    loads: 1,
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
  make.mockImplementation(() => handle);
  resetWidgetSyncForTests();
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  bootStore.set({ ready: true, hasProfile: true });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  await cacheProfile(profile); // protein 112g
  seed(30);
});

afterEach(() => {
  resetWidgetSyncForTests();
  jest.useRealTimers();
  jest.restoreAllMocks();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('widget sync (Stage 37)', () => {
  it('registers the widget once and sends today as a timeline that turns over at 2am', () => {
    syncWidget(NOW);
    expect(make).toHaveBeenCalledTimes(1);
    expect(make.mock.calls[0][0]).toBe(WIDGET_NAME);
    expect(typeof make.mock.calls[0][1]).toBe('string');
    expect(make.mock.calls[0][2]).toEqual(widgetStart());
    const entries = lastTimeline();
    expect(entries[0].date.getTime()).toBe(NOW);
    expect(entries.at(-1)?.date.getTime()).toBe(NEXT_2AM);
    expect(entries.map((e) => e.date.getTime())).toEqual([...entries.map((e) => e.date.getTime())].sort((a, b) => a - b));
    const props = entries[0].props;
    expect(entries.every((e) => e.props === props)).toBe(true);
    expect(props.links).toEqual(WIDGET_LINKS);
    expect(props.faces[0]).toMatchObject({ big: '30g', of: 'of 112g', streak: '2', lit: true, hit: false });
    expect(props.faces[0].line).toMatch(/^Next \+\d+g: .+$/);
    expect(props.faces.at(-1)).toMatchObject({ big: '0g', line: copy.widget.fresh, lit: false });
    expect(JSON.stringify(props)).not.toMatch(/calorie|kcal/i);
  });

  it('only sends again when what it shows changes, like a new log', () => {
    syncWidget(NOW);
    syncWidget(NOW + 1000);
    expect(handle.updateTimeline).toHaveBeenCalledTimes(1);
    logMeal({ foodName: 'Chicken wrap', portion: '1 wrap', servings: 1, caloriesPerServing: 450, proteinGPerServing: 40, isEstimate: true, source: 'manual' });
    syncWidget(NOW + 2000);
    expect(handle.updateTimeline).toHaveBeenCalledTimes(2);
    expect(lastTimeline()[0].props.faces[0].big).toBe('70g');
  });

  it('keeps itself current: a log sends the new ring a moment later', async () => {
    startWidgetSync();
    await settle(450);
    // With no backend in tests, boot ends signed out (the welcome face); signing in sends the day.
    expect(lastTimeline()[0].props).toEqual(widgetStart());
    bootStore.set({ ready: true, hasProfile: true });
    await settle(450);
    expect(lastTimeline()[0].props.faces[0].big).toBe('30g');
    const before = handle.updateTimeline.mock.calls.length;
    logMeal({ foodName: 'Protein shake', portion: '1 shake', servings: 1, caloriesPerServing: 160, proteinGPerServing: 30, isEstimate: true, source: 'manual' });
    await settle(450);
    expect(handle.updateTimeline.mock.calls.length).toBe(before + 1);
    expect(lastTimeline()[0].props.faces[0].big).toBe('60g');
  });

  it('changes its colors with the look of the app, by itself', async () => {
    startWidgetSync();
    await settle(450);
    const blush = lastTimeline()[0].props.look;
    await act(async () => pickLook('marble'));
    await settle(450);
    expect(lastTimeline()[0].props.look).not.toEqual(blush);
    resetAppLookForTests();
  });

  it('goes gold with the win once the target is hit', () => {
    seed(120);
    syncWidget(NOW);
    const face = lastTimeline()[0].props.faces[0];
    expect(face).toMatchObject({ hit: true, fill: 1, big: '120g' });
    expect(copy.widget.hitLines).toContain(face.line);
  });

  it('shows the welcome face after signing out', () => {
    bootStore.set({ ready: true, hasProfile: false });
    profileStore.set(null);
    syncWidget(NOW);
    expect(lastTimeline()[0].props).toEqual(widgetStart());
  });

  it('waits while Home is still loading instead of showing an empty ring', () => {
    homeDataStore.set({ server: null, status: 'loading', loads: 0 });
    syncWidget(NOW);
    expect(make).not.toHaveBeenCalled();
    expect(handle.updateTimeline).not.toHaveBeenCalled();
  });

  it('sends Android a snapshot', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    syncWidget(NOW);
    expect(handle.updateSnapshot).toHaveBeenCalledTimes(1);
    expect(handle.updateTimeline).not.toHaveBeenCalled();
    expect((handle.updateSnapshot.mock.calls[0][0] as WidgetProps).faces[0].big).toBe('30g');
  });

  it('does nothing in Expo Go, where there is no widget module', () => {
    make.mockImplementation(() => {
      throw new Error("Cannot find native module 'ExpoWidgets'");
    });
    expect(() => syncWidget(NOW)).not.toThrow();
    seed(50);
    expect(() => syncWidget(NOW)).not.toThrow();
    expect(make).toHaveBeenCalledTimes(1);
  });
});

describe('Settings widget section (Stage 37)', () => {
  it('previews the widget as it looks now, with the Lock Screen line and how to add it', async () => {
    await render(<WidgetCard />);
    await settle();
    expect(text()).toContain(copy.widget.settings.title);
    expect(allText(screen.getByTestId('widget-preview-big')).join('')).toBe('30g');
    expect(allText(screen.getByTestId('widget-preview-streak')).join('')).toContain('2');
    expect(allText(screen.getByTestId('widget-preview-line')).join('')).toMatch(/^Next \+\d+g: /);
    expect(allText(screen.getByTestId('widget-preview-lock')).join(' ')).toContain('30g of 112g protein');
    for (const step of copy.widget.settings.iosSteps) expect(text()).toContain(step);
    expect(text()).toContain(copy.widget.settings.iosTap);
    expect(text()).not.toMatch(BANNED);
    expect(text()).not.toMatch(/\bcal\b|calories/i);
  });

  it('shows Android its own steps and no Lock Screen', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await render(<WidgetCard />);
    await settle();
    for (const step of copy.widget.settings.androidSteps) expect(text()).toContain(step);
    expect(text()).toContain(copy.widget.settings.androidTap);
    expect(screen.queryByTestId('widget-preview-lock')).toBeNull();
  });

  it('celebrates in the preview once the target is hit', async () => {
    seed(115);
    await render(<WidgetCard />);
    await settle();
    expect(copy.widget.hitLines).toContain(allText(screen.getByTestId('widget-preview-line')).join(''));
  });

  it('stays hidden until Home has loaded', async () => {
    homeDataStore.set({ server: null, status: 'loading', loads: 0 });
    await render(<WidgetCard />);
    expect(screen.queryByTestId('widget-section')).toBeNull();
  });
});
