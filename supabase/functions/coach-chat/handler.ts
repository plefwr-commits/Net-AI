// Ask Coach (Stage 32): one answer to the person's latest message, from what
// the phone says about their day, the last few turns, and the eating style and
// care flags the server reads itself. One counted AI action. Past the limit, or
// on any failure, the phone's built-in coach answers instead.

import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { cleanCoachContext, cleanCoachHistory, coachReplySpec } from '../_shared/core/coachChat.ts';
import { cleanCoachMemory, cleanMemoryText } from '../_shared/core/coachMemory.ts';
import type { EatingStyle } from '../_shared/core/personal.ts';
import type { BodyProfile } from '../_shared/core/types.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, COACH_CHAT_SYSTEM, coachChatContent } from '../_shared/prompts.ts';

export interface CoachChatDeps {
  authenticate(req: Request): Promise<Caller | null>;
  loadProfile(userId: string): Promise<(BodyProfile & { eating?: EatingStyle }) | null>;
  usage: AiUsageStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
}

export async function handleCoachChat(req: Request, deps: CoachChatDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const history = cleanCoachHistory(body.messages);
  if (history.length === 0) return json({ error: 'bad_request' }, 400);

  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const profile = await deps.loadProfile(caller.userId);
  if (!profile) return json({ error: 'no_profile' }, 409);
  const context = cleanCoachContext(body.context, ctx.now.date);
  // Stage 39: what the coach remembers (kept on the phone), cleaned like everything it sends.
  const memory = cleanCoachMemory(body.memory);

  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'coach_chat',
    track: deps.track(caller),
    call: () =>
      callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: coachReplySpec({ numbersOff: context.calm?.numbersOff === true, glp1: !!context.glp1, cycle: !!context.cycle, recovery: !!context.recovery }),
        system: COACH_CHAT_SYSTEM,
        content: coachChatContent({ context, history, memory, eating: profile.eating ?? null, gentle: profile.pregnantOrBreastfeeding === true }),
        ...AI_CALL_LIMITS.coach_chat,
      }),
  });

  switch (outcome.status) {
    case 'ok': {
      // Only facts the phone would keep (never weight, health or eating less).
      const remember = outcome.value.remember.flatMap((f) => {
        const text = cleanMemoryText(f.text);
        return text ? [{ kind: f.kind, text }] : [];
      });
      return json({ status: 'ok', reply: outcome.value.reply, actions: outcome.value.actions, suggestions: outcome.value.suggestions, dish: outcome.value.dish[0] ?? null, remember });
    }
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
