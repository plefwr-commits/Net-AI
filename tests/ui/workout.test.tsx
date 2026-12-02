import { fireEvent, render, screen } from '@testing-library/react-native';

import { emptyServerSnapshot } from '@core/homeSnapshot.ts';
import { router } from 'expo-router';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { WorkoutScreen } from '@/screens/workout/WorkoutScreen.tsx';
import { homeDataStore } from '@/home/homeData.ts';
import { distanceBestLine } from '@/copy/en-US.ts';
import { lastWorkoutStore, newBestStore } from '@/workouts/workoutActions.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons, isDisabled } from './helpers.ts';

jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?|burned off|earned?|made up for)\b/i;
const loggedWorkouts = () => outbox.ops().flatMap((op) => (op.kind === 'workout_insert' ? [op.workout] : []));

beforeEach(async () => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  lastWorkoutStore.set(null);
  newBestStore.set(null);
  homeDataStore.set({ server: null, status: 'idle', loads: 0 });
  await cacheProfile(profile); // 70 kg, Lose, burn share 50
});

describe('Log a workout', () => {
  it('starts on a 30 minute moderate walk and shows the estimate and what it adds, with one amber button', async () => {
    await render(<WorkoutScreen />);
    // walk, moderate: (3.5 - 1) x 70 x 0.5 = 87.5
    expect(text()).toContain('About 70 to 110 cal');
    expect(text()).toContain("+50 cal to today's max"); // 90 logged, half is 45, shown as 50
    expect(text()).toContain("Half of what it burns is added to today's max.");
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('updates the estimate as the activity, minutes and effort change', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('activity-run'));
    await fireEvent.press(screen.getByTestId('minutes-60'));
    await fireEvent.press(screen.getByTestId('intensity-hard'));
    // run, hard: (11.5 - 1) x 70 x 1 = 735
    expect(text()).toContain('About 590 to 880 cal');
    expect(text()).toContain("+370 cal to today's max");
    expect(text()).toContain('Hard to say more than a few words.');
  });

  it('needs 5 to 300 minutes before it can log', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.changeText(screen.getByTestId('workout-minutes'), '400');
    expect(isDisabled(screen.getByTestId('log-workout'))).toBe(true);
    expect(screen.getByTestId('minutes-hint')).toBeTruthy();
    expect(screen.queryByTestId('workout-estimate')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('workout-minutes'), '20');
    expect(isDisabled(screen.getByTestId('log-workout'))).toBe(false);
  });

  it('logs in one tap: saved through the outbox, tracked, and back to Home for the pulse', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('activity-strength'));
    await fireEvent.press(screen.getByTestId('minutes-45'));
    await fireEvent.press(screen.getByTestId('log-workout'));
    expect(loggedWorkouts()).toEqual([
      expect.objectContaining({ activity: 'strength', intensity: 'moderate', minutes: 45, burnLogged: 210 }),
    ]);
    expect(track).toHaveBeenCalledWith('workout_logged', { activity: 'strength', intensity: 'moderate', minutes: 45 });
    expect(lastWorkoutStore.get()).not.toBeNull();
    expect(router.back).toHaveBeenCalled();
  });

  it('says plainly when workouts are not added, and never shows an amount', async () => {
    await cacheProfile({ ...profile, burnShare: 0 });
    await render(<WorkoutScreen />);
    expect(text()).toContain("Workouts aren't added to your max. You can change that in Settings.");
    expect(screen.queryByTestId('workout-adds')).toBeNull();
  });

  it('says "target" for Gain', async () => {
    await cacheProfile({ ...profile, goal: 'gain', burnShare: 100 });
    await render(<WorkoutScreen />);
    expect(text()).toContain("What it burns is added to today's target.");
    expect(text()).toContain("+90 cal to today's target");
  });
});

describe('Power Up, described in your own words (Stage 12)', () => {
  it('reads what you did, with your real pace, and logs it with your words', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('workout-mode-describe'));
    expect(screen.getByTestId('example-0')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('workout-describe'), 'Ran 5k in 28 min');
    expect(screen.getByTestId('workout-read-label').props.children).toBe('Running');
    expect(text()).toContain('28 min');
    expect(text()).toContain('3.1 mi'); // US units
    expect(text()).toContain('6.7 mph');
    expect(text()).toContain('10.4 MET');
    // The time came from the words: no minutes picker.
    expect(screen.queryByTestId('workout-minutes')).toBeNull();
    // (10.4 - 1) x 70 kg x 28/60 = 307.
    expect(text()).toContain('About 250 to 370 cal');
    expect(text()).toContain('Compendium of Physical Activities');
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
    await fireEvent.press(screen.getByTestId('log-workout'));
    expect(loggedWorkouts()).toEqual([
      expect.objectContaining({ activity: 'run', intensity: 'hard', minutes: 28, burnLogged: 310, burnLow: 250, burnHigh: 370, note: 'Ran 5k in 28 min' }),
    ]);
    expect(track).toHaveBeenCalledWith('workout_logged', { activity: 'run', intensity: 'hard', minutes: 28, described: true });
    expect(router.back).toHaveBeenCalled();
  });

  it('asks for the time when the words leave it out, and says so when it cannot name the activity', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('workout-mode-describe'));
    await fireEvent.press(screen.getByTestId('example-1'));
    expect(screen.getByTestId('workout-read-label').props.children).toBe('Weight training');
    await fireEvent.changeText(screen.getByTestId('workout-describe'), 'did a tough session');
    expect(screen.getByTestId('workout-read-label').props.children).toBe('Workout');
    expect(screen.getByTestId('workout-unknown')).toBeTruthy();
    expect(screen.getByTestId('workout-minutes')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('minutes-45'));
    await fireEvent.press(screen.getByTestId('log-workout'));
    // General hard effort: (6.5 - 1) x 70 x 0.75 = 289.
    expect(loggedWorkouts()).toEqual([expect.objectContaining({ activity: 'other', minutes: 45, burnLogged: 290, note: 'did a tough session' })]);
  });
});

describe('Two activities in one description (Stage 14)', () => {
  it('reads each with its own time and MET, adds the burns, and logs each as its own Power Up', async () => {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('workout-mode-describe'));
    await fireEvent.changeText(screen.getByTestId('workout-describe'), 'swam laps for half an hour and then 20 min of stretching');
    expect(text()).toContain('Read as 2 Power Ups');
    expect(screen.getByTestId('workout-part-0-label').props.children).toBe('Swimming');
    expect(screen.getByTestId('workout-part-1-label').props.children).toBe('Stretching');
    expect(screen.queryByTestId('workout-minutes')).toBeNull();
    // Swim (7.0 - 1) x 70 kg x 0.5 h = 210, stretching (2.3 - 1) x 70 x 1/3 = 30, each with its range: not 50 min of swimming (350).
    expect(text()).toContain('About 190 to 290 cal');
    await fireEvent.press(screen.getByTestId('log-workout'));
    expect(loggedWorkouts()).toEqual([
      expect.objectContaining({ activity: 'swim', minutes: 30, burnLogged: 210, note: 'swam laps for half an hour' }),
      expect.objectContaining({ activity: 'yoga', minutes: 20, burnLogged: 30, note: '20 min of stretching' }),
    ]);
    expect(router.back).toHaveBeenCalled();
  });
});

describe('Power Up pace and distance bests (Stage 13)', () => {
  const past = (id: string, distanceKm: number, minutes: number) => ({ id, date: '2026-11-01', activity: 'run' as const, minutes, distanceKm });
  beforeEach(() => {
    homeDataStore.set({
      server: { ...emptyServerSnapshot(new Date().toISOString()), distanceWorkouts: [past('r1', 5, 30), past('r2', 8, 52)] },
      status: 'ready',
      loads: 1,
    });
  });

  async function describe_(words: string) {
    await render(<WorkoutScreen />);
    await fireEvent.press(screen.getByTestId('workout-mode-describe'));
    await fireEvent.changeText(screen.getByTestId('workout-describe'), words);
  }

  it('shows live when the words beat a best', async () => {
    await describe_('ran 5k in 27 min');
    expect(screen.getByTestId('workout-beats-fastest')).toBeTruthy();
    expect(screen.queryByTestId('workout-beats-farthest')).toBeNull();
    expect(text()).toContain('Fastest yet!');
    await fireEvent.changeText(screen.getByTestId('workout-describe'), 'ran 10k in 70 min');
    expect(screen.getByTestId('workout-beats-farthest')).toBeTruthy();
    expect(screen.queryByTestId('workout-beats-fastest')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('workout-describe'), 'ran 5k in 35 min');
    expect(screen.queryByTestId('workout-beats-fastest')).toBeNull();
    expect(screen.queryByTestId('workout-beats-farthest')).toBeNull();
  });

  it('keeps the distance and hands Home the best it beat', async () => {
    await describe_('ran 5k in 27 min');
    await fireEvent.press(screen.getByTestId('log-workout'));
    expect(loggedWorkouts()).toEqual([expect.objectContaining({ activity: 'run', minutes: 27, distanceKm: 5 })]);
    const best = newBestStore.get();
    expect(best?.distance?.map((b) => [b.activity, b.kind])).toEqual([['run', 'fastest']]);
    expect(distanceBestLine(best!.distance![0], true)).toBe('Fastest run yet: 8:41 /mi.');
    expect(distanceBestLine(best!.distance![0], false)).toBe('Fastest run yet: 5:24 /km.');
  });

  it('keeps no distance for workouts that have none', async () => {
    await describe_('45 min heavy leg day');
    await fireEvent.press(screen.getByTestId('log-workout'));
    expect(loggedWorkouts()).toEqual([expect.objectContaining({ activity: 'strength', distanceKm: null })]);
    expect(newBestStore.get()).toBeNull();
  });
});
