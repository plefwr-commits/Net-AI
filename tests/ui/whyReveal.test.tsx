// The clues in "Why do I feel like this?" lie face down and turn over: the first
// one by itself, the others with a tap. On a hard day they all turn by
// themselves, slowly, and nothing bursts. With Reduce Motion they're simply open.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { addDays } from '@core/days.ts';
import type { FeelGoodDay } from '@core/feelGood.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';

import { sessionStore } from '@/auth/session.ts';
import { clearCycle, cycleStore } from '@/cycle/cycle.ts';
import { clearFeelGood, feelGoodStore } from '@/feelGood/feelGood.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { clearKind } from '@/kind/kind.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { WhyScreen } from '@/screens/why/WhyScreen.tsx';
import { duration } from '@/theme/tokens.ts';
import { clearWhy, whyStore } from '@/why/why.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/lib/supabase.ts', () => ({ getSupabase: () => ({ rpc: jest.fn() }) }));
jest.mock('@/lib/haptics.ts', () => ({ ...jest.requireActual('@/lib/haptics.ts'), playHaptic: jest.fn() }));

const TODAY = '2026-11-30';
const back = (n: number) => addDays(TODAY, -n);
const feel = (n: number, over: Partial<FeelGoodDay> = {}): FeelGoodDay => ({ date: back(n), sleep: 4, energy: 4, mood: 4, calm: 4, gut: 4, craving: null, at: `${back(n)}T15:00:00.000Z`, ...over });
/** Rough nights every third day, tired after them; the first days of her period on top. */
const before = Array.from({ length: 24 }, (_, i) => feel(i + 1, { sleep: i % 3 === 0 ? 2 : 4, energy: i % 3 === 0 ? 2 : 4 }));
const tired = feel(0, { sleep: 2, energy: 1 });
const hard = feel(0, { sleep: 2, energy: 1, mood: 2, calm: 2 });
const text = () => allText(screen.toJSON()).join(' | ').replace(/\u00a0/g, ' ');
const clues = () => screen.queryAllByTestId(/^why-clue-/).map((n) => String(n.props.testID).replace('why-clue-', ''));
const backs = () => screen.queryAllByTestId(/^why-card-/).map((n) => String(n.props.testID));

async function after(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function open(today: FeelGoodDay, days = before) {
  await cacheProfile(profile);
  await act(async () => feelGoodStore.set({ userId: 'user-1', on: null, topics: [], asked: true, days: [today, ...days] }));
  const view = await render(<WhyScreen />);
  await after(0);
  return view;
}

/** Long enough for a card to turn all the way over, with nothing measuring it. */
const TURNED = duration.clueTurnSoft + duration.slow + 50;

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-11-30T18:00:00Z') });
  await setReduceMotion(false);
  await AsyncStorage.clear();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  homeDataStore.set({ server: emptyServerSnapshot('2026-11-30T17:59:00.000Z'), status: 'ready', loads: 1 });
  cycleStore.set({ ...cycleStore.get(), userId: 'user-1', on: true, starts: [back(1), back(29), back(57)], symptoms: [{ date: TODAY, kinds: ['heavy'] }] });
  jest.clearAllMocks();
});

afterEach(async () => {
  jest.useRealTimers();
  for (const clear of [clearFeelGood, clearCycle, clearKind, clearWhy]) await clear('user-1', { erase: true });
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

it('turns the first clue over by itself, and leaves the next one for a tap', async () => {
  await open(tired);
  expect(clues()).toEqual([]);
  expect(backs().length).toBeGreaterThan(1);
  expect(text()).toContain('Another clue | Tap to turn it over');
  expect(countPrimaryButtons(screen.toJSON())).toBeLessThanOrEqual(1);
  await after(duration.clueWait + TURNED);
  expect(clues()).toEqual(['night']);
  expect(playHaptic).toHaveBeenCalledWith('cardFlip');
  // What's under the clues waits until they're all turned over.
  expect(screen.queryByTestId('why-test-any')).toBeNull();
  await after(20_000);
  expect(clues()).toEqual(['night']);
  await fireEvent.press(screen.getByTestId('why-card-1'));
  await after(TURNED);
  expect(clues()).toHaveLength(2);
});

it('keeps them turned over when she comes back to the page', async () => {
  const view = await open(tired);
  await after(duration.clueWait + TURNED);
  await view.unmount();
  await open(tired);
  expect(clues()).toEqual(['night']);
  expect(backs()).not.toContain('why-card-0');
});

it('slides one away when it was not this, and remembers it even if she leaves right then', async () => {
  const view = await open(tired);
  await after(duration.clueWait + TURNED);
  await fireEvent.press(screen.getByTestId('why-no-night'));
  await fireEvent.press(screen.getByTestId('why-no-night'));
  await view.unmount();
  await after(duration.slideAway + duration.closeUp + 50);
  expect(whyStore.get().votes).toEqual([expect.objectContaining({ clue: 'night', yes: false })]);
  await open(tired);
  expect(clues()).not.toContain('night');
});

it('turns them all by itself on a hard day, without a tap, a buzz or a petal', async () => {
  await open(hard);
  const waiting = backs().length;
  expect(waiting).toBeGreaterThan(1);
  expect(text()).not.toContain('Tap to turn it over');
  await after(duration.clueWait + waiting * duration.clueNextSoft + TURNED);
  expect(backs()).toEqual([]);
  expect(clues()).toHaveLength(waiting);
  expect(playHaptic).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId('why-did'));
  await after(500);
  expect(screen.queryByTestId('petal-burst')).toBeNull();
});

it('bursts into petals when she did the small thing on an ordinary day, and only then', async () => {
  await open(tired);
  expect(screen.queryByTestId('petal-burst')).toBeNull();
  await fireEvent.press(screen.getByTestId('why-did'));
  await after(50);
  expect(screen.getByTestId('petal-burst')).toBeTruthy();
});

it('is simply open with Reduce Motion', async () => {
  await setReduceMotion(true);
  await open(tired);
  expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled();
  expect(backs()).toEqual([]);
  expect(clues().length).toBeGreaterThan(1);
  await fireEvent.press(screen.getByTestId('why-no-night'));
  await after(0);
  expect(clues()).not.toContain('night');
});
