// Wraps every counted AI action (photo scan, swap, What fits next).
//
// 1. Reserve one action atomically. If the limit is reached, nothing is called.
// 2. Call Claude (one retry inside callStructured).
// 3. If the call failed, release the reservation: failed calls never count.

import { type AiLimitScope, aiLimitPolicy, type AiPlan, countingScope, type CountedAiAction } from './core/aiLimits.ts';
import type { StructuredResult } from './claude.ts';

export interface AiUsageStore {
  /** Atomically adds one action if under `limit`. Returns false when the limit is reached. */
  reserve(userId: string, usageDate: string, scope: AiLimitScope, limit: number): Promise<boolean>;
  release(userId: string, usageDate: string): Promise<void>;
  /** Stage 50: the caller's plan ('open' until Plus is live). Missing means 'open'. */
  plan?(userId: string): Promise<AiPlan>;
}

export interface AiCaller {
  userId: string;
  isGuest: boolean;
  /** The caller's local date (from the timezone the app sends). */
  localDate: string;
}

export type ServerTrack = (event: 'ai_limit_hit' | 'guest_scan_used', props: Record<string, unknown>) => Promise<void>;

export type AiActionOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'limit'; scope: AiLimitScope }
  | { status: 'fallback' };

async function quietly(work: () => Promise<void>, label: string): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error(`[aiGate] ${label} failed`, (error as Error)?.message);
  }
}

export async function runCountedAiAction<T>(input: {
  store: AiUsageStore;
  caller: AiCaller;
  action: CountedAiAction;
  call: () => Promise<StructuredResult<T>>;
  track: ServerTrack;
}): Promise<AiActionOutcome<T>> {
  const { store, caller, action, track } = input;
  // A plan that can't be read never takes AI away: it counts as 'open'.
  const plan: AiPlan = store.plan ? await store.plan(caller.userId).catch(() => 'open' as const) : 'open';
  const policy = aiLimitPolicy(caller.isGuest, plan);

  const reserved = await store.reserve(caller.userId, caller.localDate, policy.scope, policy.limit);
  if (!reserved) {
    await quietly(() => track('ai_limit_hit', { action, scope: policy.scope }), 'track ai_limit_hit');
    return { status: 'limit', scope: policy.scope };
  }

  let result: StructuredResult<T>;
  try {
    result = await input.call();
  } catch {
    result = { ok: false, failures: ['api_error'], attempts: 0 };
  }

  if (!result.ok) {
    await quietly(() => store.release(caller.userId, caller.localDate), 'release');
    return { status: 'fallback' };
  }
  if (caller.isGuest) await quietly(() => track('guest_scan_used', { action }), 'track guest_scan_used');
  return { status: 'ok', value: result.value };
}

type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

/** AiUsageStore backed by the reserve_ai_action / release_ai_action SQL functions. */
export function rpcUsageStore(rpc: Rpc, plan?: (userId: string) => Promise<AiPlan>): AiUsageStore {
  return {
    ...(plan ? { plan } : {}),
    async reserve(userId, usageDate, scope, limit) {
      const { data, error } = await rpc('reserve_ai_action', {
        p_user: userId,
        p_date: usageDate,
        p_scope: countingScope(scope),
        p_limit: limit,
      });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async release(userId, usageDate) {
      const { error } = await rpc('release_ai_action', { p_user: userId, p_date: usageDate });
      if (error) throw new Error(error.message);
    },
  };
}
