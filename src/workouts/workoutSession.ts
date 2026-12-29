// The workout the player runs (Stage 20): picked on Workout ideas, then played
// move by move at /workout-play.

import { router } from 'expo-router';

import type { StageGroup } from '@core/stageMoves.ts';
import type { WorkoutIdea } from '@core/workoutIdeas.ts';

import { createStore, useStore } from '@/state/store.ts';

export const workoutSessionStore = createStore<{ idea: WorkoutIdea; madeForYou: boolean; startedAt: number; /** A workout for her stage keeps its warning signs a tap away. */ stops?: StageGroup } | null>(null);

export function useWorkoutSession() {
  return useStore(workoutSessionStore);
}

export function startWorkout(idea: WorkoutIdea, madeForYou: boolean, stops?: StageGroup): void {
  workoutSessionStore.set({ idea, madeForYou, startedAt: Date.now(), stops });
  router.push('/workout-play');
}
