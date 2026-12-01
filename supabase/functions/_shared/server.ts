// Real dependencies for the Edge Functions (Deno only): Supabase admin client,
// the Claude client, AI usage store, profile loader and server-side events.

import { cleanAvoids, type EatingStyle, isDiet, isFocus } from './core/personal.ts';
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

/** The body profile, plus (Stage 11) the eating style the AI's suggestions follow. Never the name. */
export async function loadProfile(userId: string): Promise<(BodyProfile & { eating: EatingStyle }) | null> {
  const { data, error } = await adminClient()
    .from('profiles')
    .select('goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding, pace, activity_level, diet, avoid, focus')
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
    // The Pace Dial moves the max, so What fits next works from the same number as Home.
    pace: data.pace,
    activityLevel: data.activity_level,
    eating: { diet: isDiet(data.diet) ? data.diet : 'any', avoid: cleanAvoids(data.avoid), focus: isFocus(data.focus) ? data.focus : null },
  };
}

/** Just the eating style, for Craving Flip and its recipes. */
export async function loadEating(userId: string): Promise<EatingStyle | null> {
  const { data, error } = await adminClient().from('profiles').select('diet, avoid, focus').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return { diet: isDiet(data.diet) ? data.diet : 'any', avoid: cleanAvoids(data.avoid), focus: isFocus(data.focus) ? data.focus : null };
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

export function swapStore() {
  return {
    async insertSwap(userId: string, craving: string, result: { original: unknown; options: unknown }): Promise<string> {
      const { data, error } = await adminClient()
        .from('swaps')
        .insert({ user_id: userId, craving, original: result.original, options: result.options })
        .select('id')
        .single();
      if (error || !data) throw new Error(error?.message ?? 'swap not saved');
      return data.id as string;
    },
  };
}

export function recipeStore() {
  return {
    async loadSwap(swapId: string) {
      const { data, error } = await adminClient().from('swaps').select('user_id, options, recipes').eq('id', swapId).maybeSingle();
      if (error || !data) return null;
      return { userId: data.user_id as string, options: data.options, recipes: (data.recipes ?? {}) as Record<string, never> };
    },
    async saveRecipe(swapId: string, option: number, recipe: unknown) {
      const { error } = await adminClient().rpc('cache_swap_recipe', { p_swap: swapId, p_option: option, p_recipe: recipe });
      if (error) throw new Error(error.message);
    },
  };
}

export function accountAdmin() {
  return {
    /** A hard delete, so the ON DELETE CASCADE removes every row of theirs. */
    async deleteUser(userId: string): Promise<void> {
      const { error } = await adminClient().auth.admin.deleteUser(userId);
      if (error) throw new Error(error.message);
    },
    async recordDeleted(): Promise<void> {
      const { error } = await adminClient()
        .from('events')
        .insert({ user_id: null, event: 'account_deleted', props: {}, occurred_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    },
  };
}

/**
 * Exchanges a guest's refresh token on a throwaway client to learn who it
 * belongs to. Null for a token auth rejects; throws if auth can't be reached.
 */
export async function guestFromRefreshToken(token: string): Promise<{ userId: string; isAnonymous: boolean; refreshToken: string } | null> {
  const temp = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await temp.auth.refreshSession({ refresh_token: token });
  if (error) {
    const status = (error as { status?: number }).status ?? 0;
    if (status >= 400 && status < 500) return null;
    throw error;
  }
  if (!data.user || !data.session) return null;
  return { userId: data.user.id, isAnonymous: data.user.is_anonymous === true, refreshToken: data.session.refresh_token };
}

export async function claimGuestRows(guestId: string, userId: string): Promise<void> {
  const { error } = await adminClient().rpc('claim_guest', { p_guest: guestId, p_user: userId });
  if (error) throw new Error(error.message);
}
