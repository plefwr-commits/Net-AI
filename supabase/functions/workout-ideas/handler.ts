// Workout ideas (Stage 20): three different workouts built for the time, place
// and focus asked for, and the user's own words. One AI action. Burn is never
// asked of the AI: the phone logs each workout through the MET table.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { workoutIdeasSpec } from '../_shared/core/aiSchemas.ts';
import type { BodyProfile } from '../_shared/core/types.ts';
import { WORKOUT_FOCUSES, WORKOUT_PLACES, type WorkoutFocus, type WorkoutPlace } from '../_shared/core/workoutIdeas.ts';
import { cleanTasteHints } from '../_shared/core/taste.ts';
import { WORKOUT_ACTIVITIES } from '../_shared/core/workouts.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, WORKOUT_IDEAS_SYSTEM, workoutIdeasContent } from '../_shared/prompts.ts';

export interface WorkoutIdeasDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadProfile(userId: string): Promise<BodyProfile | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

const GOAL_WORDS: Record<string, string> = { lose: 'losing weight', maintain: 'staying where they are', gain: 'building up' };

export async function handleWorkoutIdeas(req: Request, deps: WorkoutIdeasDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const minutes = typeof body.minutes === 'number' && Number.isInteger(body.minutes) && body.minutes >= 5 && body.minutes <= 90 ? body.minutes : null;
  const place = (WORKOUT_PLACES as readonly unknown[]).includes(body.place) ? (body.place as WorkoutPlace) : null;
  const focus = (WORKOUT_FOCUSES as readonly unknown[]).includes(body.focus) ? (body.focus as WorkoutFocus) : null;
  if (minutes === null || !place || !focus) return json({ error: 'bad_request' }, 400);
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 200) : null;

  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const profile = await deps.loadProfile(caller.userId);
  if (!profile) return json({ error: 'no_profile' }, 409);

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'workout_ideas',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: workoutIdeasSpec(minutes),
        system: WORKOUT_IDEAS_SYSTEM,
        content: workoutIdeasContent({ minutes, place, focus, note, goal: GOAL_WORDS[profile.goal] ?? null, gentle: profile.pregnantOrBreastfeeding === true, taste: cleanTasteHints(body.taste, WORKOUT_ACTIVITIES) }),
        ...AI_CALL_LIMITS.workout_ideas,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', workouts: outcome.value.workouts });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
