// Swap It: three better versions of a craving (more protein or fiber, same
// flavor and satisfaction, real portions), plus an estimate for the craving
// itself so "Just log the original" can log it. One AI action. The result is
// saved to the swaps table; recipes load later, per card.

import type { EatingStyle } from '../_shared/core/personal.ts';
import { type AiUsageStore, runCountedAiAction, type ServerTrack } from '../_shared/aiGate.ts';
import { callerContext, type Caller } from '../_shared/caller.ts';
import { callStructured, type ClaudeMessagesApi } from '../_shared/claude.ts';
import { type SwapResult, swapSpec } from '../_shared/core/aiSchemas.ts';
import { aiLanguage } from '../_shared/core/aiLanguage.ts';
import { json, preflight, readJson } from '../_shared/http.ts';
import { AI_CALL_LIMITS, SWAP_SYSTEM, swapContent } from '../_shared/prompts.ts';

export interface SwapStore {
  /** Saves a swap and returns its id. */
  insertSwap(userId: string, craving: string, result: SwapResult): Promise<string>;
}

export interface SwapDeps {
  authenticate(req: Request): Promise<Caller | null>;
  usage: AiUsageStore;
  swaps: SwapStore;
  claude: ClaudeMessagesApi;
  model: string;
  track: (caller: Caller) => ServerTrack;
  nowMs: () => number;
  /** Stage 11: the eating style the swaps follow. */
  loadEating?: (userId: string) => Promise<EatingStyle | null>;
}

export const MAX_CRAVING_CHARS = 120;

export function cleanCraving(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const craving = value.replace(/\s+/g, ' ').trim();
  return craving.length >= 2 && craving.length <= MAX_CRAVING_CHARS ? craving : null;
}

export async function handleSwap(req: Request, deps: SwapDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  const body = await readJson(req);
  const craving = cleanCraving(body.craving);
  if (!craving) return json({ error: 'bad_craving' }, 400);
  const ctx = callerContext(caller, body.tz, deps.nowMs());
  const eating = (await deps.loadEating?.(caller.userId).catch(() => null)) ?? null;

  let swapId: string | null = null;
  const outcome = await runCountedAiAction({
    store: deps.usage,
    caller: { userId: caller.userId, isGuest: caller.isGuest, localDate: ctx.now.date },
    action: 'swap',
    track: deps.track(caller),
    call: async () => {
      const result = await callStructured({
        lang: aiLanguage(body.lang),
        api: deps.claude,
        model: deps.model,
        spec: swapSpec,
        system: SWAP_SYSTEM,
        content: swapContent(craving, eating),
        ...AI_CALL_LIMITS.swap,
      });
      if (!result.ok) return result;
      // A swap that can't be saved can't be logged as a swap: treat it as a
      // failed call, so it doesn't count toward the limit.
      try {
        swapId = await deps.swaps.insertSwap(caller.userId, craving, result.value);
      } catch {
        return { ok: false, failures: ['api_error'], attempts: result.attempts };
      }
      return result;
    },
  });

  switch (outcome.status) {
    case 'ok':
      return json({ status: 'ok', swap_id: swapId, original: outcome.value.original, options: outcome.value.options });
    case 'limit':
      return json({ status: 'limit', scope: outcome.scope });
    case 'fallback':
      return json({ status: 'fallback' });
  }
}
