// Test doubles for the Edge Function helpers.

import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages';

import type { AiUsageStore } from '../../supabase/functions/_shared/aiGate.ts';
import type { ClaudeMessagesApi } from '../../supabase/functions/_shared/claude.ts';
import type { AiLimitScope, AiPlan } from '@core/aiLimits.ts';

/** Same semantics as reserve_ai_action / release_ai_action in SQL. */
export class MemoryUsageStore implements AiUsageStore {
  rows = new Map<string, number>();
  /** Stage 50: set to test a plan; missing means 'open'. */
  plan?: (userId: string) => Promise<AiPlan>;

  private key(userId: string, date: string) {
    return `${userId}|${date}`;
  }

  used(userId: string, scope: AiLimitScope, date: string): number {
    let total = 0;
    for (const [key, count] of this.rows) {
      const [u, d] = key.split('|');
      if (u === userId && (scope === 'guest_lifetime' || d === date)) total += count;
    }
    return total;
  }

  async reserve(userId: string, date: string, scope: AiLimitScope, limit: number) {
    if (this.used(userId, scope, date) >= limit) return false;
    const key = this.key(userId, date);
    this.rows.set(key, (this.rows.get(key) ?? 0) + 1);
    return true;
  }

  async release(userId: string, date: string) {
    const key = this.key(userId, date);
    const n = this.rows.get(key) ?? 0;
    if (n > 0) this.rows.set(key, n - 1);
  }
}

export type FakeReply =
  | { text: string; stop_reason?: BetaMessage['stop_reason'] }
  | { error: Error & { status?: number } };

/** Replays scripted replies, one per call, and records every request. */
export class ScriptedClaude implements ClaudeMessagesApi {
  requests: MessageCreateParamsNonStreaming[] = [];
  options: ({ timeout?: number; maxRetries?: number } | undefined)[] = [];

  constructor(private replies: FakeReply[]) {}

  async create(body: MessageCreateParamsNonStreaming, options?: { timeout?: number; maxRetries?: number }) {
    this.requests.push(body);
    this.options.push(options);
    const reply = this.replies.shift();
    if (!reply) throw new Error('No scripted reply left');
    if ('error' in reply) throw reply.error;
    return {
      id: `msg_${this.requests.length}`,
      type: 'message',
      role: 'assistant',
      model: body.model,
      content: [{ type: 'text', text: reply.text, citations: null }],
      stop_reason: reply.stop_reason ?? 'end_turn',
      stop_sequence: null,
    } as unknown as BetaMessage;
  }
}
