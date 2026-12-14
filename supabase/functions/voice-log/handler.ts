// Talk to log (Stage 34): what someone said they ate, as foods with a portion,
// calories and protein each. One counted AI action. The phone already turned
// the speech into words on the device, so only that text comes here; it's
// passed to Claude and never stored. Past the limit, or on any failure, the
// phone looks each food up in the food list instead.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { voiceLogSpec } from '../_shared/core/aiSchemas.ts';
import { cleanTranscript } from '../_shared/core/voiceMeal.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, VOICE_LOG_SYSTEM, voiceLogContent } from '../_shared/prompts.ts';

export interface VoiceLogDeps {
  authenticate(req: Request): Promise<Caller | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export async function handleVoiceLog(req: Request, deps: VoiceLogDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const text = cleanTranscript(body.text);
  if (!text) return json({ error: 'bad_request' }, 400);
  const ctx = callerContext(caller, body.tz, deps.nowMs());

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'voice_log',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: voiceLogSpec,
        system: VOICE_LOG_SYSTEM,
        content: voiceLogContent(text),
        ...AI_CALL_LIMITS.voice_log,
      }),
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', items: outcome.value.items });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
