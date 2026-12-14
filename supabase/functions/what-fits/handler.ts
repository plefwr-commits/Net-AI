// What fits next? ONE suggestion (a snack or meal) that fits what's open in the
// max and helps close the protein gap; for Gain, it helps reach the target. At
// or over the max it still suggests the most protein-dense light option, and
// the app adds "At your max. If you're still hungry, this fits best."
//
// The phone sends what it has eaten today (including meals still saving), so
// the suggestion matches what the user sees.

import type { EatingStyle } from '../_shared/core/personal.ts';
import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { whatFitsSpec, type WhatFitsResult } from '../_shared/core/aiSchemas.ts';
import type { BodyProfile } from '../_shared/core/types.ts';
import { cleanTasteHints } from '../_shared/core/taste.ts';
import { WORKOUT_ACTIVITIES } from '../_shared/core/workouts.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, WHAT_FITS_SYSTEM, whatFitsContent } from '../_shared/prompts.ts';
import { fitsRoom, roomFor } from '../_shared/room.ts';

export interface WhatFitsDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadProfile(userId: string): Promise<(BodyProfile & { eating?: EatingStyle }) | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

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
  const room = roomFor(profile, ctx.now.date, body);
  const { targets, atOrOverMax } = room;

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'what_fits',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: {
          ...whatFitsSpec,
          check: (s: WhatFitsResult) => (fitsRoom(room, s.calories) ? null : 'does not fit the max'),
        },
        system: WHAT_FITS_SYSTEM,
        content: whatFitsContent({
          mode: targets.mode,
          calorieRoomKcal: room.roomKcal,
          proteinGapG: room.proteinGapG,
          atOrOverMax,
          localHour: Math.floor((ctx.now.minutes % (24 * 60)) / 60),
          eating: profile.eating,
          taste: cleanTasteHints(body.taste, WORKOUT_ACTIVITIES),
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
