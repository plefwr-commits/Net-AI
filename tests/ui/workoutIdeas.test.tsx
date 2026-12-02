import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { BUILT_IN_WORKOUTS } from '@core/workoutIdeas.ts';

import { track } from '@/analytics/index.ts';
import { sessionStore } from '@/auth/session.ts';
import { setOutboxForTests } from '@/offline/index.ts';
import type { Outbox } from '@/offline/outbox.ts';
import { cacheProfile } from '@/profile/profile.ts';
import { WorkoutIdeasScreen } from '@/screens/workout/WorkoutIdeasScreen.tsx';
import { WorkoutPlayerScreen } from '@/screens/workout/WorkoutPlayerScreen.tsx';
import { requestWorkoutIdeas } from '@/workouts/workoutIdeasApi.ts';
import { workoutSessionStore } from '@/workouts/workoutSession.ts';

import { profile, SwitchableServer, testOutbox } from './fixtures.ts';
import { allText, countPrimaryButtons } from './helpers.ts';

jest.mock('@/workouts/workoutIdeasApi.ts', () => ({ requestWorkoutIdeas: jest.fn() }));
jest.mock('@/analytics/index.ts', () => ({ track: jest.fn(), analytics: () => ({ flush: jest.fn(), restore: jest.fn() }) }));

let outbox: Outbox;
const text = () => allText(screen.toJSON()).join(' | ');
const BANNED = /\b(left|remaining|budgets?|goals?)\b/i;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const made = {
  key: 'ai-1-0',
  name: 'Dumbbell burner',
  hook: 'Two dumbbells, all of you',
  place: 'home' as const,
  focus: 'strength' as const,
  minutes: 20,
  activity: 'strength' as const,
  intensity: 'hard' as const,
  rounds: 2,
  moves: [
    { name: 'Goblet squat', detail: '12 reps', seconds: null },
    { name: 'Plank', detail: '3 sec', seconds: 3 },
  ],
};

beforeEach(async () => {
  jest.clearAllMocks();
  sessionStore.set({ status: 'ready', userId: 'user-1', isGuest: false });
  outbox = testOutbox(new SwitchableServer());
  setOutboxForTests('user-1', outbox);
  await cacheProfile(profile);
  workoutSessionStore.set(null);
});

describe('Workout ideas (Stage 20)', () => {
  it('shows ready-made workouts that follow the picks, with one way to make your own', async () => {
    await render(<WorkoutIdeasScreen />);
    expect(screen.getByTestId('workout-idea-full-body-30')).toBeTruthy(); // 20 min, home, full body
    await fireEvent.press(screen.getByTestId('workout-ideas-place-gym'));
    await fireEvent.press(screen.getByTestId('workout-ideas-focus-strength'));
    await fireEvent.press(screen.getByTestId('workout-ideas-time-45'));
    expect(screen.getByTestId('workout-idea-gym-push-pull')).toBeTruthy();
    expect(screen.getByTestId('workout-idea-gym-legs')).toBeTruthy();
    expect(screen.queryByTestId('workout-idea-full-body-30')).toBeNull();
    expect(countPrimaryButtons(screen.toJSON())).toBe(1);
    expect(text()).not.toMatch(BANNED);
  });

  it('makes three workouts for you with the AI, from your picks and words', async () => {
    (requestWorkoutIdeas as jest.Mock).mockResolvedValue({ status: 'ok', workouts: [made, { ...made, key: 'ai-1-1', name: 'Tempo legs' }, { ...made, key: 'ai-1-2', name: 'Core finisher' }] });
    await render(<WorkoutIdeasScreen />);
    await fireEvent.press(screen.getByTestId('workout-ideas-focus-strength'));
    await fireEvent.changeText(screen.getByTestId('workout-ideas-note'), 'Only two dumbbells');
    await fireEvent.press(screen.getByTestId('workout-ideas-make'));
    await flush();
    expect(requestWorkoutIdeas).toHaveBeenCalledWith({ minutes: 20, place: 'home', focus: 'strength', note: 'Only two dumbbells' });
    expect(screen.getByTestId('workout-ideas-made')).toBeTruthy();
    expect(text()).toContain('Made for you');
    expect(text()).toContain('Dumbbell burner');
    expect(text()).toContain('Tempo legs');
    expect(track).toHaveBeenCalledWith('workout_ideas_made', { minutes: 20, place: 'home', focus: 'strength' });
    await fireEvent.press(screen.getByTestId('workout-idea-ai-1-0-start'));
    expect(workoutSessionStore.get()?.idea.name).toBe('Dumbbell burner');
    expect(workoutSessionStore.get()?.madeForYou).toBe(true);
    expect(router.push).toHaveBeenCalledWith('/workout-play');
  });

  it('keeps the ready-made ones at the AI limit or when it cannot build one', async () => {
    (requestWorkoutIdeas as jest.Mock).mockResolvedValueOnce({ status: 'limit', scope: 'user_daily' }).mockResolvedValueOnce({ status: 'fallback' });
    await render(<WorkoutIdeasScreen />);
    await fireEvent.press(screen.getByTestId('workout-ideas-make'));
    await flush();
    expect(screen.getByTestId('workout-ideas-limit')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('workout-ideas-make'));
    await flush();
    expect(screen.getByTestId('workout-ideas-fallback')).toBeTruthy();
    expect(screen.getByTestId('workout-ideas-ready')).toBeTruthy();
  });
});

describe('The workout player (Stage 20)', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-02T18:00:00Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('runs every move round by round, counts down timed ones, and logs it as a Power Up', async () => {
    workoutSessionStore.set({ idea: made, madeForYou: true, startedAt: Date.now() });
    await render(<WorkoutPlayerScreen />);
    expect(screen.getByTestId('workout-play-move-of').props.children).toBe('Move 1 of 4');
    expect(screen.getByTestId('workout-play-round').props.children).toBe('Round 1 of 2');
    expect(text()).toContain('Goblet squat');
    expect(screen.queryByTestId('workout-play-timer')).toBeNull(); // reps: no timer
    expect(text()).toContain('Up next: Plank');

    await fireEvent.press(screen.getByTestId('workout-play-next'));
    expect(screen.getByTestId('workout-play-left').props.children).toBe('0:03');
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('workout-play-time-up')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('workout-play-next'));
    expect(screen.getByTestId('workout-play-round').props.children).toBe('Round 2 of 2');
    await fireEvent.press(screen.getByTestId('workout-play-back'));
    expect(screen.getByTestId('workout-play-move-of').props.children).toBe('Move 2 of 4');
    await fireEvent.press(screen.getByTestId('workout-play-next'));
    await fireEvent.press(screen.getByTestId('workout-play-next'));
    expect(screen.getByTestId('workout-play-next')).toBeTruthy();
    expect(text()).toContain('Finish workout');

    await act(async () => {
      jest.setSystemTime(new Date('2026-12-02T18:18:00Z'));
    });
    await fireEvent.press(screen.getByTestId('workout-play-next'));
    expect(screen.getByTestId('workout-play-done')).toBeTruthy();
    expect(screen.getByTestId('workout-play-summary').props.children).toBe('18 min, 4 moves. That counts.');
    await fireEvent.press(screen.getByTestId('workout-play-log'));
    const logged = outbox.ops().flatMap((op) => (op.kind === 'workout_insert' ? [op.workout] : []));
    expect(logged).toEqual([expect.objectContaining({ activity: 'strength', intensity: 'hard', minutes: 18, note: 'Dumbbell burner' })]);
    expect(track).toHaveBeenCalledWith('workout_idea_done', { activity: 'strength', minutes: 18, made: 'ai' });
    expect(router.dismissTo).toHaveBeenCalledWith('/home');
    expect(workoutSessionStore.get()).toBeNull();
  });

  it('pauses a timed move', async () => {
    const plank = BUILT_IN_WORKOUTS.find((w) => w.key === 'core-ten');
    if (!plank) throw new Error('no core-ten');
    workoutSessionStore.set({ idea: plank, madeForYou: false, startedAt: Date.now() });
    await render(<WorkoutPlayerScreen />);
    expect(screen.getByTestId('workout-play-left').props.children).toBe('0:45');
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('workout-play-left').props.children).toBe('0:43');
    await fireEvent.press(screen.getByTestId('workout-play-pause'));
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('workout-play-left').props.children).toBe('0:43');
  });
});
