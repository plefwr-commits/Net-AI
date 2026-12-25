// Eating out (Stage 36): where someone is eating, as the orders there with the
// most protein, each with power-ups that add more. One counted AI action. The
// phone sends the place as typed, which isn't stored. Past the limit, or on any
// failure, the phone uses its built-in guide for that kind of place. (A photo of
// a menu is Menu Scan's, in ../menu-scan.)

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { eatingOutSpec } from '../_shared/core/aiSchemas.ts';
import { cleanPlace } from '../_shared/core/eatingOut.ts';
import type { EatingStyle } from '../_shared/core/personal.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, EATING_OUT_SYSTEM, eatingOutContent } from '../_shared/prompts.ts';

export interface EatingOutDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadEating(userId: string): Promise<EatingStyle | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export async function handleEatingOut(req: Request, deps: EatingOutDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const place = cleanPlace(body.place);
  if (!place) return json({ error: 'bad_request' }, 400);
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const eating = await deps.loadEating(caller.userId).catch(() => null);

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'eating_out',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: eatingOutSpec,
        system: EATING_OUT_SYSTEM,
        content: eatingOutContent({ place, eating }),
        ...AI_CALL_LIMITS.eating_out,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', place: outcome.value.place, picks: outcome.value.picks });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
