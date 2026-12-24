import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { FeelCheck, LabRun } from '@core/feel.ts';
import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { clearFeel, feelStore } from '@/feel/feel.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore } from '@/home/homeData.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { LabScreen } from '@/screens/feel/LabScreen.tsx';
import { HealthScreen } from '@/screens/health/HealthScreen.tsx';

import { meal, profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, setReduceMotion } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

const text = () => allText(screen.toJSON()).join(' | ');
const words = (id: string) => allText(screen.getByTestId(id)).join('');
const BANNED = /\b(left|remaining|budgets?|goals?|calories?|cal|weight|eat less|eating less|skip)\b/i;

// Wednesday 2026-12-09, noon in Chicago (UTC-6 in December).
const NOW = new Date('2026-12-09T18:00:00Z');
const at = (date: string, hour: number, protein: number): MealRecord =>
  meal({ proteinGPerServing: protein, proteinGAtLog: protein, loggedAt: new Date(Date.parse(`${date}T00:00:00Z`) + (hour + 6) * 3600_000).toISOString() });
const check = (date: string, energy: number, mood = 3, gut = 3): FeelCheck => ({ date, slot: 'morning', energy, mood, gut, at: `${date}T15:00:00.000Z` });
const dates = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

function serve(meals: MealRecord[]) {
  homeDataStore.set({
    server: { ...emptyServerSnapshot('2026-12-09T17:59:00.000Z'), recentFrom: '2026-10-01T18:00:00.000Z', recentMeals: meals },
    status: 'ready',
    loads: 1,
  });
}

async function seed(checks: FeelCheck[], runs: LabRun[] = []) {
  await act(async () => feelStore.set({ userId: 'user-1', checks, runs }));
}

async function flush() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

async function open() {
  await cacheProfile(profile);
  await render(<LabScreen />);
  await flush();
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate'] });
  await AsyncStorage.clear();
  await clearFeel('user-1', { erase: true });
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  setOutboxForTests('user-1', testOutbox(new SwitchableServer()));
  serve([]);
});

afterEach(async () => {
  jest.useRealTimers();
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
});

describe('Food and feel lab (Stage 44)', () => {
  it('starts with six 7-day experiments, one suggested, and starts one with a tap', async () => {
    await open();
    expect(track).toHaveBeenCalledWith('lab_opened');
    expect(words('lab-title')).toBe('Food and feel lab');
    expect(words('lab-week-checks')).toBe('0 feel checks this week');
    const picks = screen.getAllByTestId(/^lab-pick-[a-z_]+$/).map((n) => n.props.testID);
    expect(picks).toEqual(['lab-pick-strong_start', 'lab-pick-fiber_up', 'lab-pick-five_plants', 'lab-pick-protein_days', 'lab-pick-move_daily', 'lab-pick-steady_meals']);
    expect(screen.getByTestId('lab-suggested')).toBeTruthy();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(words('lab-patterns-empty')).toContain('Feel checks on 0 of 6 days so far.');
    expect(text()).not.toMatch(BANNED);

    await fireEvent.press(screen.getByTestId('lab-start-five_plants'));
    expect(track).toHaveBeenCalledWith('lab_started', { key: 'five_plants' });
    expect(words('lab-note')).toBe('Five plants a day starts today. Feel checks make it count.');
    expect(words('lab-current-name')).toBe('Five plants a day');
    expect(text()).toContain('Day 1 of 7');
    expect(screen.getByTestId('lab-tube-1').props.accessibilityLabel).toBe('Day 1, today');
    expect(screen.getByTestId('lab-tube-7').props.accessibilityLabel).toBe('Day 7, still to come');
    expect(screen.queryByTestId('lab-pick-strong_start')).toBeNull();
    expect(feelStore.get().runs).toEqual([{ key: 'five_plants', start: '2026-12-09', seen: false }]);
    expect(JSON.parse((await AsyncStorage.getItem('net-ai/feel/v1/user-1')) ?? '{}').runs).toHaveLength(1);
  });

  it('fills a tube for each day that did the habit, marks the days with a feel check, and can stop', async () => {
    serve([at('2026-12-07', 8, 32), at('2026-12-08', 8, 10), at('2026-12-08', 13, 40)]);
    await seed([check('2026-12-07', 4), check('2026-12-09', 3)], [{ key: 'strong_start', start: '2026-12-07', seen: false }]);
    await open();
    expect(screen.getByTestId('lab-tube-1').props.accessibilityLabel).toBe('Day 1, done');
    expect(screen.getByTestId('lab-tube-2').props.accessibilityLabel).toBe('Day 2, not done');
    expect(screen.getByTestId('lab-tube-3').props.accessibilityLabel).toBe('Day 3, today');
    expect(screen.getByTestId('lab-tube-4').props.accessibilityLabel).toBe('Day 4, still to come');
    expect(screen.getByTestId('lab-tube-1-felt')).toBeTruthy();
    expect(screen.queryByTestId('lab-tube-2-felt')).toBeNull();
    expect(screen.getByTestId('lab-tube-3-felt')).toBeTruthy();
    expect(words('lab-today')).toBe('Not yet today: a first meal with 25g or more protein');
    expect(words('lab-felt')).toBe('Habit on 1 of 7 days. 2 of 3 days with a feel check.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(0);

    await fireEvent.press(screen.getByTestId('lab-stop'));
    expect(words('lab-note')).toBe('Stopped. Pick another whenever you like.');
    expect(screen.queryByTestId('lab-current')).toBeNull();
    expect(screen.getByTestId('lab-pick-strong_start')).toBeTruthy();
    expect(feelStore.get().runs).toEqual([]);
  });

  it('says Done today once today did the habit', async () => {
    serve([at('2026-12-09', 8, 35)]);
    await seed([], [{ key: 'strong_start', start: '2026-12-08', seen: false }]);
    await open();
    expect(words('lab-today')).toBe('Done today');
    expect(screen.getByTestId('lab-tube-2').props.accessibilityLabel).toBe('Day 2, today');
  });

  it('reveals a finished experiment with a tap: a keeper, against the two weeks before', async () => {
    serve(dates('2026-12-01', 7).map((d) => at(d, 8, 32)));
    await seed(
      [...dates('2026-11-24', 7).map((d) => check(d, 2)), ...dates('2026-12-01', 7).map((d) => check(d, 4))],
      [{ key: 'strong_start', start: '2026-12-01', seen: false }],
    );
    await open();
    expect(screen.getByTestId('lab-ready')).toBeTruthy();
    expect(text()).toContain('Seven days of Strong start. Here is what your feel checks say.');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(screen.queryByTestId('lab-pick-fiber_up')).toBeNull();

    await fireEvent.press(screen.getByTestId('lab-reveal'));
    expect(words('lab-verdict')).toBe('A keeper!');
    expect(words('lab-verdict-body')).toBe('Strong start lifted your energy. Worth keeping.');
    expect(words('lab-against')).toBe('Compared with the 2 weeks before');
    expect(words('lab-result-energy-change')).toBe('+2');
    expect(words('lab-result-mood-change')).toBe('same');
    expect(track).toHaveBeenCalledWith('lab_result', { key: 'strong_start', verdict: 'keeper' });
    await flush();
    expect(feelStore.get().runs[0]).toEqual({ key: 'strong_start', start: '2026-12-01', seen: true, outcome: { verdict: 'keeper', best: 'energy', change: 2 } });
    expect(words('lab-past')).toContain('Strong start, from Dec 1: A keeper!');
    expect(words('lab-past')).toContain('Energy +2');
    // Its pattern shows up too.
    expect(text()).toContain('On strong-start days, your energy averaged 4, against 2 on other days.');

    await fireEvent.press(screen.getByTestId('lab-another'));
    expect(screen.queryByTestId('lab-result')).toBeNull();
    // Never the one just run.
    expect(screen.getAllByTestId(/^lab-pick-[a-z_]+$/)[0].props.testID).toBe('lab-pick-fiber_up');
    expect(text()).not.toMatch(BANNED);
  });

  it('tells a flat week or one with too few checks honestly', async () => {
    serve(dates('2026-12-01', 7).map((d) => at(d, 8, 32)));
    await seed([...dates('2026-11-24', 7).map((d) => check(d, 3)), ...dates('2026-12-01', 7).map((d) => check(d, 3))], [{ key: 'strong_start', start: '2026-12-01', seen: false }]);
    await open();
    await fireEvent.press(screen.getByTestId('lab-reveal'));
    expect(words('lab-verdict')).toBe('No big change');
    expect(words('lab-verdict-body')).toBe('Your feel checks held steady during Strong start. That is a result too.');
    screen.unmount();

    await clearFeel('user-1', { erase: true });
    await seed([check('2026-12-02', 5)], [{ key: 'strong_start', start: '2026-12-01', seen: false }]);
    await open();
    await fireEvent.press(screen.getByTestId('lab-reveal'));
    expect(words('lab-verdict')).toBe('Not enough feel checks');
    expect(screen.queryByTestId('lab-against')).toBeNull();
    await fireEvent.press(screen.getByTestId('lab-again'));
    expect(words('lab-current-name')).toBe('Strong start');
    expect(feelStore.get().runs[0]).toEqual({ key: 'strong_start', start: '2026-12-09', seen: false });
  });

  it('shows patterns from their own feel checks, and suggests testing one for real', async () => {
    serve([at('2026-12-02', 8, 32), at('2026-12-03', 8, 10), at('2026-12-04', 8, 32), at('2026-12-05', 8, 10), at('2026-12-06', 8, 32), at('2026-12-07', 8, 10)]);
    await seed(dates('2026-12-02', 6).map((d, i) => check(d, i % 2 === 0 ? 5 : 3)));
    await open();
    // The last 7 days (Dec 3 to 9).
    expect(words('lab-week-checks')).toBe('5 feel checks this week');
    expect(screen.getByTestId('lab-pattern-strong_start')).toBeTruthy();
    expect(text()).toContain('Strong starts');
    expect(text()).toContain('Energy +2');
    expect(text()).toContain('On strong-start days, your energy averaged 5, against 3 on other days.');
    expect(text()).toContain('3 days with it, 3 without');
    expect(screen.getAllByTestId(/^lab-pick-[a-z_]+$/)[0].props.testID).toBe('lab-pick-strong_start');
    expect(words('lab-hint')).toBe('Your notes already hint it lifts your energy. Test it for real.');
    await fireEvent.press(screen.getByTestId('lab-pattern-strong_start-test'));
    expect(words('lab-current-name')).toBe('Strong start');
    expect(screen.queryByTestId('lab-pattern-strong_start-test')).toBeNull();
  });

  it('says when there are enough checks but no clear pattern yet', async () => {
    await seed(dates('2026-12-02', 6).map((d) => check(d, 3)));
    await open();
    expect(words('lab-patterns-empty')).toContain('No clear patterns yet.');
  });

  it('bubbles, fills and stamps with motion on, and stops cleanly', async () => {
    await setReduceMotion(false);
    serve(dates('2026-12-01', 7).map((d) => at(d, 8, 32)));
    await seed([...dates('2026-11-24', 7).map((d) => check(d, 2)), ...dates('2026-12-01', 7).map((d) => check(d, 4))], [{ key: 'strong_start', start: '2026-12-01', seen: false }]);
    await open();
    await fireEvent.press(screen.getByTestId('lab-reveal'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(words('lab-verdict')).toBe('A keeper!');
    await fireEvent.press(screen.getByTestId('lab-again'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByTestId('lab-tube-1')).toBeTruthy();
    screen.unmount();
    await setReduceMotion(true);
  }, 15_000);
});

describe('Food and feel lab on the Health tab (Stage 44)', () => {
  beforeEach(() => {
    resetWaterForTests();
  });

  it('opens the lab for a man, and shows the day of the experiment running', async () => {
    await cacheProfile({ ...profile, sex: 'male' });
    await render(<HealthScreen />);
    await flush();
    expect(words('health-lab-line')).toBe('Find out what lifts your energy, mood and tummy.');
    await fireEvent.press(screen.getByTestId('health-lab'));
    expect(router.push).toHaveBeenCalledWith('/lab');
    await seed([], [{ key: 'move_daily', start: '2026-12-07', seen: false }]);
    expect(words('health-lab-line')).toBe('Lab day 3 of 7: Move daily');
    await seed([], [{ key: 'move_daily', start: '2026-12-01', seen: false }]);
    expect(words('health-lab-line')).toBe('Your lab result is ready');
  });
});
