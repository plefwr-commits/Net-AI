// The Meal ideas deck: five different, protein-first ideas for a meal, each
// fitting the day (the room the phone shows, workouts included), each with
// its recipe so swiping through the deck makes no more calls. One AI action.

import type { EatingStyle } from '../_shared/core/personal.ts';
import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { MEAL_KINDS, type MealKind, mealIdeasSpec } from '../_shared/core/aiSchemas.ts';
import type { BodyProfile } from '../_shared/core/types.ts';
import { cleanTasteHints } from '../_shared/core/taste.ts';
import { WORKOUT_ACTIVITIES } from '../_shared/core/workouts.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, MEAL_IDEAS_SYSTEM, mealIdeasContent } from '../_shared/prompts.ts';
import { fitsRoom, roomFor } from '../_shared/room.ts';

export interface MealIdeasDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadProfile(userId: string): Promise<(BodyProfile & { eating?: EatingStyle }) | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

function mealKind(value: unknown): MealKind | null {
  return typeof value === 'string' && (MEAL_KINDS as readonly string[]).includes(value) ? (value as MealKind) : null;
}

export async function handleMealIdeas(req: Request, deps: MealIdeasDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const meal = mealKind(body.meal);
  if (!meal) return json({ error: 'bad_meal' }, 400);
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const profile = await deps.loadProfile(caller.userId);
  if (!profile) return json({ error: 'no_profile' }, 409);

  const room = roomFor(profile, ctx.now.date, body);
  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'meal_ideas',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: mealIdeasSpec((calories) => fitsRoom(room, calories)),
        system: MEAL_IDEAS_SYSTEM,
        content: mealIdeasContent({
          meal,
          mode: room.targets.mode,
          calorieRoomKcal: room.roomKcal,
          proteinGapG: room.proteinGapG,
          atOrOverMax: room.atOrOverMax,
          localHour: Math.floor((ctx.now.minutes % (24 * 60)) / 60),
          eating: profile.eating,
          taste: cleanTasteHints(body.taste, WORKOUT_ACTIVITIES),
        }),
        ...AI_CALL_LIMITS.meal_ideas,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', ideas: outcome.value.ideas, at_max: room.atOrOverMax });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
