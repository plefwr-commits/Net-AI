// Real dependencies for the Edge Functions (Deno only): Supabase admin client,
// the Claude client, AI usage store, profile loader and server-side events.

import Anthropic from '@anthropic-ai/sdk';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { rpcUsageStore, type ServerTrack } from './aiGate.ts';
import { bearerToken, type Caller } from './caller.ts';
import { type ClaudeMessagesApi, type ModelRole, resolveModel } from './claude.ts';
import type { BodyProfile } from './core/types.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

let admin: SupabaseClient | null = null;

export function adminClient(): SupabaseClient {
  if (!admin) {
    admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return admin;
}

export async function authenticate(req: Request): Promise<Caller | null> {
  const token = bearerToken(req);
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  if (error || !data.user) return null;
  return { userId: data.user.id, isGuest: data.user.is_anonymous === true };
}

export async function loadProfile(userId: string): Promise<BodyProfile | null> {
  const { data, error } = await adminClient()
    .from('profiles')
    .select('goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    goal: data.goal,
    sex: data.sex,
    birthDate: data.birth_date,
    heightCm: Number(data.height_cm),
    weightKg: Number(data.weight_kg),
    pregnantOrBreastfeeding: data.pregnant_or_breastfeeding,
  };
}

export function usageStore() {
  return rpcUsageStore((fn, args) => adminClient().rpc(fn, args));
}

let claude: ClaudeMessagesApi | null = null;

export function claudeApi(): ClaudeMessagesApi {
  if (!claude) claude = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') }).beta.messages;
  return claude;
}

export function model(role: ModelRole): string {
  return resolveModel(role, (name) => Deno.env.get(name));
}

/** Server-side analytics (ai_limit_hit, guest_scan_used). Never blocks the response. */
export function serverTrack(caller: Caller): ServerTrack {
  return async (event, props) => {
    await adminClient()
      .from('events')
      .insert({ user_id: caller.userId, event, props, occurred_at: new Date().toISOString() });
  };
}
