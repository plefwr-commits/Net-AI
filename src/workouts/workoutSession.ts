// The workout the player runs (Stage 20): picked on Workout ideas, then played
// move by move at /workout-play.

import { router } from 'expo-router';

import type { StageGroup } from '@core/stageMoves.ts';
import type { WorkoutIdea } from '@core/workoutIdeas.ts';

import { createStore, useStore } from '@/state/store.ts';

/** A workout for her stage: whose warning signs stay a tap away, and how far along the drawings show her (0 to 1). */
export interface ForHer {
  stops: StageGroup;
  bump: number;
}

export const workoutSessionStore = createStore<{ idea: WorkoutIdea; madeForYou: boolean; startedAt: number; her?: ForHer } | null>(null);

export function useWorkoutSession() {
  return useStore(workoutSessionStore);
}

export function startWorkout(idea: WorkoutIdea, madeForYou: boolean, her?: ForHer): void {
  workoutSessionStore.set({ idea, madeForYou, startedAt: Date.now(), her });
  router.push('/workout-play');
}
