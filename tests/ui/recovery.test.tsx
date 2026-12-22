// Stage 48: recovery days and the muscle streak on Home, the streak on
// Progress, and "Log a strength workout" opening Power Up with strength picked.
// Nothing about either is ever sent, not even as an analytics event.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import type { MealRecord } from '@core/meals.ts';
import type { Profile } from '@/profile/profile.ts';
import type { WorkoutRecord } from '@core/workouts.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { badgeQueueStore, resetBadgeState } from '@/badges/badgeState.ts';
import { appOpenStore } from '@/boot/appOpen.ts';
import { calmStore, clearCalm } from '@/calm/calm.ts';
import { checkinStore, clearCheckins } from '@/checkin/dayCheckin.ts';
import { chefSessionStore } from '@/cook/chefSession.ts';
import { clearFeel } from '@/feel/feel.ts';
import { resetGardenState } from '@/garden/garden.ts';
import { clearGlp1, glp1Store } from '@/glp1/glp1.ts';
import { resetShieldUpForTests } from '@/glp1/shieldUp.ts';
import { resetWaterForTests } from '@/health/water.ts';
import { homeDataStore, shownNudgeStore } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { levelUpStore, resetLevelState } from '@/levels/levelState.ts';
import { earlierLogStore, lastLogStore, momentTriggerStore } from '@/meals/mealActions.ts';
import { momentStore } from '@/moments/momentStore.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { weekDoneStore } from '@/quests/questState.ts';
import { resetCelebrationsForTests } from '@/recovery/celebrate.ts';
import { clearRecovery, recoveryStore } from '@/recovery/recovery.ts';
import { HomeScreen } from '@/screens/home/HomeScreen.tsx';
import { moreOpenStore } from '@/screens/home/NowFeed.tsx';
import { ProgressScreen } from '@/screens/progress/ProgressScreen.tsx';
import { WorkoutScreen } from '@/screens/workout/WorkoutScreen.tsx';
import { resetSeasonState } from '@/seasons/seasonState.ts';

import { meal, profile, snapshotJson, SwitchableServer, testOutbox, workout } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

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
const words = (id: string) => allText(screen.getByTestId(id)).join('').replace(/[-\u{F0000}-\u{FFFFD}]/gu, '');
const label = (id: string) => screen.getByTestId(id).props.accessibilityLabel as string;
const BANNED = /\b(left|remaining|budgets?|goals?|ate less|eating less|eat less|skip(ped)?|guilt|cheat|slip up)\b/i;
const seen = { milestones: ['first_meal'], momentsSeen: [{ kind: 'weekly_recap', period_key: '2026-11-23' }] };
// Monday 2026-11-30, noon in Chicago.
const TODAY = '2026-11-30';
const WATER_KEY = `net-ai/water/v1/user-1/${TODAY}`;
const RECOVERY_KEY = 'net-ai/recovery/v1/user-1';

/** Nothing about recovery days or the muscle streak is ever tracked. */
function expectNothingSent() {
  expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toMatch(/recover|recharge|muscle|lock|streak_week|sleep/i);
}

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

async function checkIn(hours: number, quality: 1 | 2 | 3 | 4 | 5) {
  await act(async () => checkinStore.set({ userId: 'user-1', days: { [TODAY]: { date: TODAY, quality, hours, dayType: 'full', wakeMinutes: 420, stepsDone: false } } }));
}

async function renderHome(meals: MealRecord[] = [], workouts: WorkoutRecord[] = [], who: Profile = profile) {
  moreOpenStore.set(true);
  rpc.mockResolvedValue({ data: snapshotJson({ ...seen, meals, workouts, profile: who }), error: null });
  await cacheProfile(who);
  await render(<HomeScreen />);
  await flush();
  await quietToasts();
}

/** A meal at noon in Chicago on a day, with this much protein. */
const eat = (date: string, protein: number, over: Partial<MealRecord> = {}) =>
  meal({ foodName: `Lunch ${date}`, loggedAt: `${date}T18:00:00.000Z`, proteinGPerServing: protein, proteinGAtLog: protein, ...over });
/** A strength workout on a day. */
const lift = (date: string, minutes = 40, intensity: WorkoutRecord['intensity'] = 'moderate') =>
  workout({ date, activity: 'strength', minutes, intensity, loggedAt: `${date}T17:00:00.000Z` });

/** Muscle days on Tuesday and Thursday of the weeks starting these Mondays. */
function lockedWeeks(...mondays: string[]) {
  const days = mondays.flatMap((m) => {
    const [y, mo, d] = m.split('-').map(Number);
    const at = (plus: number) => new Date(Date.UTC(y, mo - 1, d + plus)).toISOString().slice(0, 10);
    return [at(1), at(3)];
  });
  return { meals: days.map((d) => eat(d, 120)), workouts: days.map((d) => lift(d)) };
}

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
  resetLevelState();
  resetBadgeState();
  resetSeasonState();
  resetGardenState();
  resetWaterForTests();
  resetShieldUpForTests();
  resetCelebrationsForTests();
  await clearFeel('user-1', { erase: true });
  await clearCalm('user-1', { erase: true });
  await clearGlp1('user-1', { erase: true });
  await clearCheckins('user-1', { erase: true });
  await clearRecovery('user-1', { erase: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Recovery days on Home (Stage 48)', () => {
  it('shows nothing after a good night and an easy day', async () => {
    await checkIn(8, 4);
    await renderHome([eat(TODAY, 30)], [workout({ date: TODAY, activity: 'walk', minutes: 30, intensity: 'easy' })]);
    expect(screen.queryByTestId('recovery-card')).toBeNull();
    // Under 40, no lifts lately: no muscle card either.
    expect(screen.queryByTestId('muscle-card')).toBeNull();
    expect(screen.queryByTestId('muscle-invite')).toBeNull();
  });

  it('after a short night: why, that hunger is normal, the recharge, two dishes and a tip', async () => {
    await checkIn(5, 3);
    await renderHome([eat(TODAY, 20)]);
    expect(screen.getByTestId('recovery-card')).toBeTruthy();
    expect(words('recovery-title')).toBe('Short night. Time to recharge.');
    expect(words('recovery-chip-sleep')).toBe('5 hours of sleep');
    expect(words('recovery-normal')).toBe('Hunger and cravings often run higher after a short or rough night. That is normal today, not a slip.');
    expect(words('recovery-count')).toBe('0 of 3');
    expect(label('recovery-battery')).toBe('Recharge: 0 of 3 done');
    expect(label('recovery-part-protein')).toBe('Protein-packed meal: not yet');
    expect(label('recovery-part-water')).toBe('Half your water: not yet');
    expect(screen.getAllByTestId(/^recovery-dish-/)).toHaveLength(2);
    expect(words('recovery-tip')).toBe('Tonight, an earlier wind-down sets up a better tomorrow.');
    expect(screen.queryByTestId('recovery-recharged')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('after a rough night, says so without the hours', async () => {
    await checkIn(8, 1);
    await renderHome([]);
    expect(words('recovery-title')).toBe('Rough night. Easy does it.');
    expect(words('recovery-chip-rough')).toBe('A rough night');
    expect(screen.queryByTestId('recovery-chip-sleep')).toBeNull();
  });

  it('after a hard workout yesterday, a refuel day with the workout tip', async () => {
    await checkIn(8, 4);
    await renderHome([], [lift('2026-11-29', 60, 'hard')]);
    expect(words('recovery-title')).toBe('Big workout. Refuel day.');
    expect(words('recovery-chip-workout')).toBe('60-min strength workout yesterday');
    expect(words('recovery-normal')).toBe('Hunger often runs higher after a hard workout. Your muscles are rebuilding, so feed them well.');
    expect(words('recovery-tip')).toBe('Protein spread across the day helps your muscles rebuild.');
  });

  it('fills with a protein-packed meal and fiber, adds a glass with a tap, and pops once when recharged', async () => {
    await checkIn(5, 3);
    await AsyncStorage.setItem(WATER_KEY, '4');
    await renderHome([eat(TODAY, 32, { plants: ['lentils'], fiberGPerServing: 12 })]);
    expect(words('recovery-count')).toBe('2 of 3');
    expect(label('recovery-part-protein')).toBe('Protein-packed meal: done');
    expect(label('recovery-part-fiber')).toBe('Fiber with a meal: done');
    expect(screen.queryByTestId('recovery-battery-bolt')).toBeNull();

    await fireEvent.press(screen.getByTestId('recovery-part-water'));
    await flush();
    expect(await AsyncStorage.getItem(WATER_KEY)).toBe('5');
    expect(words('recovery-count')).toBe('3 of 3');
    expect(label('recovery-battery')).toBe('Recharge: 3 of 3 done');
    expect(screen.getByTestId('recovery-battery-bolt')).toBeTruthy();
    expect(words('recovery-recharged')).toBe('Recharged! Steady energy for the rest of today.');
    expect(JSON.parse((await AsyncStorage.getItem(RECOVERY_KEY)) ?? '{}').rechargedDays).toEqual([TODAY]);

    // Seen again later: still full, no second pop.
    await screen.unmount();
    await render(<HomeScreen />);
    await flush();
    expect(words('recovery-recharged')).toBe('Recharged!');
    expect(recoveryStore.get().rechargedDays).toEqual([TODAY]);
    expectNothingSent();
  });

  it('hides the grams with numbers off', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await checkIn(5, 3);
    await renderHome([]);
    const dish = screen.getAllByTestId(/^recovery-dish-/)[0];
    expect(allText(dish).join(' ')).not.toMatch(/\d+g/);
    expect(allText(dish).join(' ')).toMatch(/\d+ min/);
  });
});

describe('The muscle streak on Home (Stage 48)', () => {
  it('shows once they lift: the week, what today still needs, and no log link after a lift', async () => {
    await renderHome([eat(TODAY, 30)], [lift(TODAY)]);
    expect(screen.getByTestId('muscle-card')).toBeTruthy();
    expect(words('muscle-streak')).toBe('Start your streak');
    expect(words('muscle-week-count')).toBe('0 of 2 muscle days this week');
    expect(words('muscle-today')).toBe('You lifted today. 82g more protein makes it a muscle day.');
    expect(label(`muscle-day-${TODAY}`)).toBe('Monday: lifted');
    expect(label('muscle-day-2026-12-06')).toBe('Sunday: not yet');
    expect(screen.queryByTestId('muscle-log')).toBeNull();
    expect(screen.queryByTestId('muscle-up')).toBeNull();
    expect(allText(screen.toJSON()).filter((t) => BANNED.test(t))).toEqual([]);
    expectNothingSent();
  });

  it('with numbers off, what today needs has no grams', async () => {
    await act(async () => calmStore.set({ userId: 'user-1', numbersOff: true, quietUntil: null, fullness: [] }));
    await renderHome([eat(TODAY, 30)], [lift(TODAY)]);
    expect(words('muscle-today')).toBe('You lifted today. Hit your protein to make it a muscle day.');
  });

  it('a muscle day pops once, locked weeks make the streak, and they are kept on the phone', async () => {
    const past = lockedWeeks('2026-11-16', '2026-11-23');
    await renderHome([...past.meals, eat(TODAY, 120)], [...past.workouts, lift(TODAY)]);
    expect(words('muscle-streak')).toBe('2-week streak');
    expect(words('muscle-up')).toBe('Muscle day!');
    expect(words('muscle-today')).toBe('Muscle day! Lifting plus protein is how muscle grows.');
    expect(words('muscle-week-count')).toBe('1 of 2 muscle days this week');
    expect(label(`muscle-day-${TODAY}`)).toBe('Monday: muscle day');
    expect(screen.getByTestId('muscle-flexing')).toBeTruthy();
    await flush();
    const kept = JSON.parse((await AsyncStorage.getItem(RECOVERY_KEY)) ?? '{}');
    expect(kept.lockedWeeks).toEqual(['2026-11-23', '2026-11-16']);
    expect(kept.muscleDays).toEqual([TODAY]);

    await screen.unmount();
    await render(<HomeScreen />);
    await flush();
    expect(screen.queryByTestId('muscle-up')).toBeNull();
    expectNothingSent();
  });

  it('keeps the streak past what the phone holds, and shows the best run', async () => {
    await AsyncStorage.setItem(
      RECOVERY_KEY,
      JSON.stringify({ lockedWeeks: ['2026-11-23', '2026-11-16', '2026-11-09', '2026-10-19', '2026-10-12', '2026-10-05', '2026-09-28'], muscleDays: [], rechargedDays: [] }),
    );
    await renderHome([eat(TODAY, 30)]);
    expect(words('muscle-streak')).toBe('3-week streak');
    expect(words('muscle-best')).toBe('Best: 4 weeks');
    expect(words('muscle-today')).toBe('Lift and hit your protein on the same day for a muscle day.');
    await fireEvent.press(screen.getByTestId('muscle-log'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/workout', params: { activity: 'strength' } });
  });

  it('invites those 40 and up, and those on a GLP-1 medicine, but never while pregnant', async () => {
    const older: Profile = { ...profile, birthDate: '1980-03-01' };
    await renderHome([], [], older);
    expect(words('muscle-invite-body')).toBe(
      'Two strength workouts a week, each on a day you hit your protein, build and keep muscle. It matters more with every year after 40.',
    );
    expect(screen.queryByTestId('muscle-card')).toBeNull();
    await screen.unmount();

    await act(async () => glp1Store.set({ userId: 'user-1', on: true, form: 'weekly', shotDay: 1, tummy: [], shieldDays: [] }));
    await renderHome([]);
    expect(words('muscle-invite-body')).toBe('On a GLP-1 medicine, strength workouts and protein are what protect your muscle. Two muscle days a week is the aim.');
    await screen.unmount();

    await act(async () => glp1Store.set({ userId: 'user-1', on: false, form: null, shotDay: null, tummy: [], shieldDays: [] }));
    await renderHome([], [], { ...older, goal: 'maintain', pregnantOrBreastfeeding: true });
    expect(screen.queryByTestId('muscle-invite')).toBeNull();
  });
});

describe('The muscle streak elsewhere (Stage 48)', () => {
  function serve(meals: MealRecord[], workouts: WorkoutRecord[]) {
    homeDataStore.set({
      server: { ...emptyServerSnapshot('2026-11-30T17:59:00.000Z'), recentFrom: '2026-10-26T18:00:00.000Z', recentMeals: meals, recentWorkouts: workouts },
      status: 'ready',
      loads: 1,
    });
  }

  it('Progress shows the last eight weeks once they lift', async () => {
    const past = lockedWeeks('2026-11-09', '2026-11-23');
    serve(past.meals, past.workouts);
    await cacheProfile(profile);
    await render(<ProgressScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(words('muscle-progress-streak')).toBe('1-week streak');
    expect(screen.getAllByTestId(/^muscle-week-\d{4}-\d{2}-\d{2}$/)).toHaveLength(8);
    expect(label('muscle-week-2026-11-23')).toBe('Week of Nov 23: locked in');
    expect(label('muscle-week-2026-11-16')).toBe('Week of Nov 16: not locked in');
    expect(label('muscle-week-2026-11-09')).toBe('Week of Nov 9: locked in');
    await screen.unmount();

    serve([eat(TODAY, 120)], []);
    await render(<ProgressScreen />);
    await flush();
    await fireEvent.press(screen.getByTestId('progress-view-moves'));
    expect(screen.queryByTestId('muscle-progress')).toBeNull();
  });

  it('Power Up opens with strength picked from the muscle streak', async () => {
    const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
    params.useLocalSearchParams.mockReturnValue({ activity: 'strength' });
    serve([], []);
    await cacheProfile(profile);
    await render(<WorkoutScreen />);
    expect(screen.getByTestId('activity-strength').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('activity-walk').props.accessibilityState).toMatchObject({ selected: false });
    params.useLocalSearchParams.mockReturnValue({});
    await screen.unmount();

    params.useLocalSearchParams.mockReturnValue({ activity: 'skydiving' });
    await render(<WorkoutScreen />);
    expect(screen.getByTestId('activity-walk').props.accessibilityState).toMatchObject({ selected: true });
    params.useLocalSearchParams.mockReturnValue({});
  });
});
