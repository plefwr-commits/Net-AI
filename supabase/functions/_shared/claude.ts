// The only way the backend calls Claude. Every call returns structured JSON that
// is checked against its spec. An invalid response (or an API error) is retried
// once; if the second attempt fails too, the caller shows its fallback and the
// AI action is released, so it does not count toward the limit.

import type {
  BetaContentBlockParam,
  BetaMessage,
  MessageCreateParamsNonStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';

import { type AiLanguage, withLanguage } from './core/aiLanguage.ts';
import type { AiResponseSpec } from './core/aiSchemas.ts';
import { findBannedAiPhraseDeep, sanitizeAiDeep } from './core/aiText.ts';
import { roomier, toJsonSchema, validate } from './core/schema.ts';

export type ModelRole = 'vision' | 'text';

/** Photo scan uses the vision model; What fits next, Swap It and recipes use the text model. */
export const MODEL_ENV_VARS: Record<ModelRole, string> = {
  vision: 'CLAUDE_MODEL_VISION',
  text: 'CLAUDE_MODEL_TEXT',
};

export const DEFAULT_MODELS: Record<ModelRole, string> = {
  vision: 'claude-sonnet-5-5',
  text: 'claude-haiku-5-5',
};

export function resolveModel(role: ModelRole, readEnv: (name: string) => string | undefined): string {
  const fromEnv = readEnv(MODEL_ENV_VARS[role])?.trim();
  return fromEnv ? fromEnv : DEFAULT_MODELS[role];
}

/**
 * Server-side refusal fallback. With "default", a model that has no fallback
 * simply runs alone, so this is safe whatever CLAUDE_MODEL_* is set to.
 */
export const SERVER_FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** First try plus one retry. */
export const MAX_ATTEMPTS = 2;
/** Less than this over from the budget is too little to try again in. */
export const MIN_RETRY_MS = 5_000;

/** The slice of the SDK this module needs; `new Anthropic().beta.messages` satisfies it. */
export interface ClaudeMessagesApi {
  create(
    body: MessageCreateParamsNonStreaming,
    options?: { timeout?: number; maxRetries?: number },
  ): Promise<BetaMessage>;
}

export interface StructuredCall<T> {
  api: ClaudeMessagesApi;
  model: string;
  spec: AiResponseSpec<T>;
  system: string;
  content: BetaContentBlockParam[];
  maxTokens: number;
  /** Per attempt. The SDK's own retries are off so the latency budget holds. */
  timeoutMs: number;
  /** For both tries together, when one alone may need most of it: a retry only gets what's over, and is left out when that's too little. */
  budgetMs?: number;
  effort?: 'low' | 'medium' | 'high';
  /** Stage 53: the language the person reads (English unless they chose Spanish). */
  lang?: AiLanguage;
}

export type AttemptFailure =
  | 'api_error'
  | 'refusal'
  | 'truncated'
  | 'no_text'
  | 'invalid_json'
  | 'schema'
  | 'rules'
  | 'banned_phrase';

export type StructuredResult<T> =
  | { ok: true; value: T; attempts: number; model: string }
  | { ok: false; failures: AttemptFailure[]; attempts: number };

type Attempt<T> = { ok: true; value: T; model: string } | { ok: false; failure: AttemptFailure; detail?: string };

export function buildRequest<T>(call: StructuredCall<T>): MessageCreateParamsNonStreaming {
  return {
    model: call.model,
    max_tokens: call.maxTokens,
    system: withLanguage(call.system, call.lang),
    messages: [{ role: 'user', content: call.content }],
    output_config: {
      effort: call.effort ?? 'low',
      format: { type: 'json_schema', schema: toJsonSchema(call.spec.schema) },
    },
    betas: [SERVER_FALLBACK_BETA],
    fallbacks: 'default',
  };
}

/** Spanish answers get this much more room in every text limit. */
export const SPANISH_TEXT_ROOM = 1.25;

/** Checks one raw text response against a spec. Exported for tests. */
export function parseStructured<T>(spec: AiResponseSpec<T>, text: string, lang?: AiLanguage): Attempt<T> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, failure: 'invalid_json' };
  }
  const cleaned = sanitizeAiDeep(parsed);
  const problems = validate(lang === 'es' ? roomier(spec.schema, SPANISH_TEXT_ROOM) : spec.schema, cleaned);
  if (problems.length > 0) return { ok: false, failure: 'schema', detail: problems.slice(0, 3).join('; ') };
  const banned = spec.copied ? null : findBannedAiPhraseDeep(cleaned);
  if (banned) return { ok: false, failure: 'banned_phrase', detail: banned };
  const ruleProblem = spec.check?.(cleaned as T) ?? null;
  if (ruleProblem) return { ok: false, failure: 'rules', detail: ruleProblem };
  return { ok: true, value: cleaned as T, model: '' };
}

async function attemptOnce<T>(call: StructuredCall<T>, timeout: number): Promise<Attempt<T>> {
  let message: BetaMessage;
  try {
    message = await call.api.create(buildRequest(call), { timeout, maxRetries: 0 });
  } catch (error) {
    const status = (error as { status?: number })?.status;
    console.error(`[claude] ${call.spec.name} request failed`, status ?? (error as Error)?.name);
    return { ok: false, failure: 'api_error' };
  }
  if (message.stop_reason === 'refusal') return { ok: false, failure: 'refusal' };
  if (message.stop_reason === 'max_tokens') return { ok: false, failure: 'truncated' };
  // Newer models can stop this way when an answer never fit the schema: never
  // read it. The SDK's type doesn't list it yet.
  if ((message.stop_reason as string | null) === 'schema_enforcement_failed') return { ok: false, failure: 'schema' };
  const text = message.content
    .map((block) => (block.type === 'text' ? block.text : ''))
    .join('')
    .trim();
  if (!text) return { ok: false, failure: 'no_text' };
  const result = parseStructured(call.spec, text, call.lang);
  return result.ok ? { ...result, model: message.model } : result;
}

export async function callStructured<T>(call: StructuredCall<T>): Promise<StructuredResult<T>> {
  const failures: AttemptFailure[] = [];
  const began = Date.now();
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const spare = call.budgetMs === undefined ? call.timeoutMs : Math.min(call.timeoutMs, call.budgetMs - (Date.now() - began));
    if (attempt > 1 && spare < MIN_RETRY_MS) break;
    const outcome = await attemptOnce(call, spare);
    if (outcome.ok) return { ok: true, value: outcome.value, attempts: attempt, model: outcome.model };
    if (outcome.detail) console.warn(`[claude] ${call.spec.name} attempt ${attempt}: ${outcome.failure} (${outcome.detail})`);
    failures.push(outcome.failure);
  }
  return { ok: false, failures, attempts: failures.length };
}
