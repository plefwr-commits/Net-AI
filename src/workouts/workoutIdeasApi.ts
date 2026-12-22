// Asks the workout-ideas Edge Function for three workouts built for the time,
// place and focus picked (Stage 20). Anything that isn't a clean answer is a
// fallback, and the screen keeps its ready-made workouts.

import type { AiLimitScope } from '@core/aiLimits.ts';
import type { AiWorkoutIdea } from '@core/aiSchemas.ts';
import type { WorkoutFocus, WorkoutIdea, WorkoutPlace } from '@core/workoutIdeas.ts';

import { AI_WAIT_MS } from '@/lib/aiWait.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { currentTasteHints } from '@/learn/taste.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { currentLanguage } from '@/copy/languageState.ts';

export type WorkoutIdeasResponse = { status: 'ok'; workouts: WorkoutIdea[] } | { status: 'limit'; scope: AiLimitScope } | { status: 'fallback' };

export interface WorkoutAsk {
  minutes: number;
  place: WorkoutPlace;
  focus: WorkoutFocus;
  note: string | null;
}

/** The AI's workout, in the app's shape (seconds 0 is a move done by reps). */
export function fromAiWorkout(w: AiWorkoutIdea, ask: WorkoutAsk, i: number, at: number): WorkoutIdea {
  return {
    key: `ai-${at}-${i}`,
    name: w.name,
    hook: w.hook,
    place: ask.place,
    focus: ask.focus,
    minutes: ask.minutes,
    activity: w.activity,
    intensity: w.intensity,
    rounds: w.rounds,
    moves: w.moves.map((m) => ({ name: m.name, detail: m.detail, seconds: m.seconds > 0 ? m.seconds : null })),
  };
}

export async function requestWorkoutIdeas(ask: WorkoutAsk): Promise<WorkoutIdeasResponse> {
  try {
    const { data, error } = await getSupabase().functions.invoke('workout-ideas', {
      timeout: AI_WAIT_MS['workout-ideas'],
      body: { tz: deviceTimeZone(), lang: currentLanguage(), minutes: ask.minutes, place: ask.place, focus: ask.focus, note: ask.note, taste: currentTasteHints() },
    });
    if (error || !data) return { status: 'fallback' };
    if (data.status === 'ok' && Array.isArray(data.workouts)) {
      const at = Date.now();
      return { status: 'ok', workouts: (data.workouts as AiWorkoutIdea[]).map((w, i) => fromAiWorkout(w, ask, i, at)) };
    }
    if (data.status === 'limit') return { status: 'limit', scope: data.scope as AiLimitScope };
    return { status: 'fallback' };
  } catch {
    return { status: 'fallback' };
  }
}
