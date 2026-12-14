// Eating out (Stage 36): where someone is eating, as the orders there with the
// most protein, each with power-ups that add more. One counted AI action. The
// phone sends either the place as typed or a menu photo it has resized to at
// most 1024 px; neither is stored. Past the limit, or on any failure, the phone
// uses its built-in guide for that kind of place.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { eatingOutSpec } from '../_shared/core/aiSchemas.ts';
import { cleanPlace } from '../_shared/core/eatingOut.ts';
import type { EatingStyle } from '../_shared/core/personal.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { isUsableJpeg } from '../_shared/image.ts';
import { AI_CALL_LIMITS, EATING_OUT_SYSTEM, eatingOutContent } from '../_shared/prompts.ts';

export interface EatingOutDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadEating(userId: string): Promise<EatingStyle | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  /** A place's name is read by the text model, a menu photo by the vision model. */
  textModel: string;
  visionModel: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export async function handleEatingOut(req: Request, deps: EatingOutDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const image = body.image_base64 === undefined ? null : isUsableJpeg(body.image_base64) ? body.image_base64 : undefined;
  if (image === undefined) return json({ error: 'bad_image' }, 400);
  const place = image ? null : cleanPlace(body.place);
  if (!image && !place) return json({ error: 'bad_request' }, 400);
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
        model: image ? deps.visionModel : deps.textModel,
        spec: eatingOutSpec,
        system: EATING_OUT_SYSTEM,
        content: eatingOutContent({ place, imageBase64: image, eating }),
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
