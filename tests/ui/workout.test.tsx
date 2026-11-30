import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { WorkoutScreen } from '@/screens/workout/WorkoutScreen.tsx';
import { lastWorkoutStore } from '@/workouts/workoutActions.ts';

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
