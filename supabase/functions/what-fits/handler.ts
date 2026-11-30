// What fits next? ONE suggestion (a snack or meal) that fits what's open in the
// max and helps close the protein gap; for Gain, it helps reach the target. At
// or over the max it still suggests the most protein-dense light option, and
// the app adds "At your max. If you're still hungry, this fits best."
//
// The phone sends what it has eaten today (including meals still saving), so
// the suggestion matches what the user sees.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { whatFitsSpec, type WhatFitsResult } from '../_shared/core/aiSchemas.ts';
import { computeTargets } from '../_shared/core/nutrition.ts';
import { isAtOrOverMax } from '../_shared/core/status.ts';
import type { BodyProfile } from '../_shared/core/types.ts';
import { clampNumber, json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, WHAT_FITS_SYSTEM, whatFitsContent } from '../_shared/prompts.ts';

export interface WhatFitsDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadProfile(userId: string): Promise<BodyProfile | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

/** A suggestion over this much room isn't one that "fits". */
const FIT_TOLERANCE_KCAL = 25;
/** A ceiling on the workout bonus the phone can claim. */
const MAX_WORKOUT_BONUS_KCAL = 3000;
/** Below this much room, the suggestion is a light option rather than a fit. */
const MIN_ROOM_FOR_FIT_KCAL = 150;

export async function handleWhatFits(req: Request, deps: WhatFitsDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const profile = await deps.loadProfile(caller.userId);
  if (!profile) return json({ error: 'no_profile' }, 409);

  // Today's workouts add to the max; the phone sends what it shows (Stage 3).
  const bonus = clampNumber(body.workout_bonus_kcal, 0, MAX_WORKOUT_BONUS_KCAL, 0);
  const base = computeTargets(profile, ctx.now.date);
  const targets = { ...base, calories: base.calories + Math.round(bonus) };
  const eatenKcal = clampNumber(body.eaten_kcal, 0, 30_000, 0);
  const eatenProtein = clampNumber(body.eaten_protein_g, 0, 2_000, 0);
  const atOrOverMax = isAtOrOverMax(targets.mode, targets.calories, eatenKcal);
  const room = Math.max(0, targets.calories - eatenKcal);
  const mustFit = targets.mode === 'max' && !atOrOverMax && room >= MIN_ROOM_FOR_FIT_KCAL;

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'what_fits',
    track: deps.track(caller),
    call: () =>
      callStructured({
        api: deps.claude,
        model: deps.model,
        spec: {
          ...whatFitsSpec,
          check: (s: WhatFitsResult) => (mustFit && s.calories > room + FIT_TOLERANCE_KCAL ? 'does not fit the max' : null),
        },
        system: WHAT_FITS_SYSTEM,
        content: whatFitsContent({
          mode: targets.mode,
          calorieRoomKcal: room,
          proteinGapG: Math.max(0, targets.proteinG - eatenProtein),
          atOrOverMax,
          localHour: Math.floor((ctx.now.minutes % (24 * 60)) / 60),
        }),
        ...AI_CALL_LIMITS.what_fits,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', suggestion: outcome.value, at_max: atOrOverMax });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
