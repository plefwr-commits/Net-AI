// Real dependencies for the Edge Functions (Deno only): Supabase admin client,
// the Claude client, AI usage store, profile loader and server-side events.

import { cleanKitchens } from './core/kitchens.ts';
import { cleanAvoids, cleanPractices, type EatingStyle, isDiet, isFocus } from './core/personal.ts';
import Anthropic from '@anthropic-ai/sdk';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { rpcUsageStore, type ServerTrack } from './aiGate.ts';
import type { AiPlan } from './core/aiLimits.ts';
import { isPlusActive, type PlusRecord, recordFromRow, rowFromRecord } from './core/plus.ts';
import { bearerToken, type Caller } from './caller.ts';
import { type ClaudeMessagesApi, type ModelRole, resolveModel } from './claude.ts';
import { FOOD_IMAGE_BUCKET } from './core/foodImage.ts';
import { isPrivateAddress, isPublicHost, type ParsedLink, parseLink, resolveLocation } from './core/recipeLink.ts';
import type { BodyProfile } from './core/types.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  /** Not on every runtime: checked before use. */
  resolveDns?: (host: string, type: 'A' | 'AAAA') => Promise<string[]>;
};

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
    .select('goal, sex, birth_date, height_cm, weight_kg, pregnant_or_breastfeeding, pace, activity_level, diet, avoid, focus, practices, kitchens')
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
    eating: { diet: isDiet(data.diet) ? data.diet : 'any', avoid: cleanAvoids(data.avoid), focus: isFocus(data.focus) ? data.focus : null, practices: cleanPractices(data.practices), kitchens: cleanKitchens(data.kitchens) },
  };
}

/** Just the eating style, for Craving Flip and its recipes. */
export async function loadEating(userId: string): Promise<EatingStyle | null> {
  const { data, error } = await adminClient().from('profiles').select('diet, avoid, focus, practices, kitchens').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return { diet: isDiet(data.diet) ? data.diet : 'any', avoid: cleanAvoids(data.avoid), focus: isFocus(data.focus) ? data.focus : null, practices: cleanPractices(data.practices), kitchens: cleanKitchens(data.kitchens) };
}

/** The eating style, and whether they're pregnant or breastfeeding (Recipe from a link). */
export async function loadEater(userId: string): Promise<{ eating: EatingStyle; gentle: boolean } | null> {
  const { data, error } = await adminClient().from('profiles').select('diet, avoid, focus, practices, kitchens, pregnant_or_breastfeeding').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return {
    eating: { diet: isDiet(data.diet) ? data.diet : 'any', avoid: cleanAvoids(data.avoid), focus: isFocus(data.focus) ? data.focus : null, practices: cleanPractices(data.practices), kitchens: cleanKitchens(data.kitchens) },
    gentle: data.pregnant_or_breastfeeding === true,
  };
}

export function usageStore() {
  return rpcUsageStore((fn, args) => adminClient().rpc(fn, args), plusPlan);
}

/**
 * Stage 50: someone's AI plan. Plus counts as soon as the webhook has it,
 * live or not, and so does a month given by a friend's invite (Stage 57).
 * Everyone else is 'free' once the PLUS_LIVE secret is "true", and 'open'
 * (the old 40 a day) until then.
 */
const PLUS_COLUMNS = 'active, step, pending_step, months_paid, step_months, trial, will_renew, expires_at, store, last_event_ms';

export async function plusPlan(userId: string): Promise<AiPlan> {
  const live = Deno.env.get('PLUS_LIVE') === 'true';
  const { data, error } = await adminClient().from('plus_subscriptions').select(PLUS_COLUMNS).eq('user_id', userId).maybeSingle();
  if (error) return 'open';
  if (isPlusActive(recordFromRow(data), Date.now())) return 'plus';
  if (await giftedPlus(userId)) return 'plus';
  return live ? 'free' : 'open';
}

/** Stage 57: a month of Plus from an invite, running right now. Unreadable counts as none. */
async function giftedPlus(userId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await adminClient().from('plus_gifts').select('id').eq('user_id', userId).lte('starts_at', now).gt('ends_at', now).limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

/** What plus-webhook needs: its secret, the event log, the rows and server-side events. */
export function plusWebhookDeps() {
  const db = () => adminClient();
  return {
    secret: Deno.env.get('REVENUECAT_WEBHOOK_SECRET') || undefined,
    acceptTestStore: Deno.env.get('PLUS_ACCEPT_TEST_STORE') === 'true',
    async claimEvent(id: string, type: string): Promise<boolean> {
      const { error } = await db().from('plus_events').insert({ id, type: type.slice(0, 60) });
      if (!error) return true;
      if (error.code === '23505') return false;
      throw new Error(error.message);
    },
    async forgetEvent(id: string): Promise<void> {
      await db().from('plus_events').delete().eq('id', id);
    },
    async load(userId: string): Promise<{ record: PlusRecord | null; version: number | null }> {
      const { data, error } = await db().from('plus_subscriptions').select(`${PLUS_COLUMNS}, version`).eq('user_id', userId).maybeSingle();
      if (error) throw new Error(error.message);
      return { record: recordFromRow(data), version: data ? Number(data.version) || 0 : null };
    },
    async save(userId: string, record: PlusRecord, version: number | null): Promise<'saved' | 'no_user' | 'conflict'> {
      const row = rowFromRecord(userId, record, Date.now());
      if (version === null) {
        const { error } = await db().from('plus_subscriptions').insert({ ...row, version: 0 });
        if (!error) return 'saved';
        // Another save made the row first.
        if (error.code === '23505') return 'conflict';
        // The account was deleted: nothing to keep.
        if (error.code === '23503') return 'no_user';
        throw new Error(error.message);
      }
      const { data, error } = await db()
        .from('plus_subscriptions')
        .update({ ...row, version: version + 1 })
        .eq('user_id', userId)
        .eq('version', version)
        .select('user_id');
      if (error) throw new Error(error.message);
      return Array.isArray(data) && data.length > 0 ? 'saved' : 'conflict';
    },
    async track(userId: string, event: 'plus_paid' | 'plus_cancelled' | 'plus_expired', props: Record<string, unknown>): Promise<void> {
      await db().from('events').insert({ user_id: userId, event, props, occurred_at: new Date().toISOString() });
    },
  };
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
    /**
     * Stage 50: removes them from RevenueCat (their purchase history there),
     * when the REVENUECAT_SECRET_KEY secret is set. RevenueCat's app user id
     * is the Supabase user id.
     */
    async forgetStoreCustomer(userId: string): Promise<void> {
      const key = Deno.env.get('REVENUECAT_SECRET_KEY');
      if (!key) return;
      const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${key}` },
      });
      // 404: RevenueCat never knew them.
      if (!res.ok && res.status !== 404) throw new Error(`revenuecat ${res.status}`);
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

// ---------- Stage 16: food pictures ----------

/** The public food-images bucket, through the service role. */
export function foodImageStore() {
  const bucket = () => adminClient().storage.from(FOOD_IMAGE_BUCKET);
  return {
    async exists(path: string) {
      const res = await fetch(bucket().getPublicUrl(path).data.publicUrl, { method: 'HEAD' });
      return res.ok;
    },
    async upload(path: string, bytes: Uint8Array, contentType: string) {
      const { error } = await bucket().upload(path, bytes, { contentType, upsert: true, cacheControl: '31536000' });
      if (error) throw new Error(error.message);
    },
    publicUrl(path: string) {
      return bucket().getPublicUrl(path).data.publicUrl;
    },
  };
}

export async function claimFoodImage(userId: string, day: string, limits: { perUserPerDay: number; perDay: number }): Promise<boolean> {
  const { data, error } = await adminClient().rpc('claim_food_image', {
    p_user: userId,
    p_day: day,
    p_user_max: limits.perUserPerDay,
    p_day_max: limits.perDay,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

function fromBase64(b64: string): Uint8Array {
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * Draws a picture with OpenAI's Images API when OPENAI_API_KEY is set (a
 * Supabase secret); null otherwise. FOOD_IMAGE_MODEL and FOOD_IMAGE_QUALITY
 * change the model and quality without a deploy.
 */
export function foodImageGenerator(): ((prompt: string) => Promise<{ bytes: Uint8Array; contentType: string }>) | null {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) return null;
  const model = Deno.env.get('FOOD_IMAGE_MODEL') || 'gpt-image-1';
  const quality = Deno.env.get('FOOD_IMAGE_QUALITY') || 'low';
  return async (prompt) => {
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, prompt, n: 1, size: '1536x1024', quality, output_format: 'webp', output_compression: 80 }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`image api ${res.status}`);
    const body = (await res.json()) as { data?: { b64_json?: string; url?: string }[] };
    const item = body.data?.[0];
    if (item?.b64_json) return { bytes: fromBase64(item.b64_json), contentType: 'image/webp' };
    if (item?.url) {
      const img = await fetch(item.url, { signal: AbortSignal.timeout(30_000) });
      if (!img.ok) throw new Error(`image download ${img.status}`);
      return { bytes: new Uint8Array(await img.arrayBuffer()), contentType: img.headers.get('content-type') ?? 'image/png' };
    }
    throw new Error('no image in the answer');
  };
}

// ---------- Stage 38: opening a recipe link ----------

const PAGE_TIMEOUT_MS = 8_000;
const PAGE_MAX_BYTES = 1_500_000;
const PAGE_MAX_HOPS = 5;
const PAGE_AGENT = 'Mozilla/5.0 (compatible; NetAI-RecipeReader/1.0)';

/** Whether a host's addresses are all on the public web (when this runtime can look them up). */
async function resolvesPublic(host: string): Promise<boolean> {
  if (!Deno.resolveDns) return true;
  const found: string[] = [];
  for (const type of ['A', 'AAAA'] as const) {
    try {
      found.push(...(await Deno.resolveDns(host, type)));
    } catch {
      // No records of this type.
    }
  }
  return found.length > 0 && !found.some(isPrivateAddress);
}

async function readCapped(res: Response, max: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const bytes = new Uint8Array(Math.min(size, max));
  let at = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, bytes.length - at));
    bytes.set(part, at);
    at += part.byteLength;
    if (at >= bytes.length) break;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/**
 * Opens a public web page for its recipe: GET only, no cookies, at most 1.5 MB,
 * and each redirect checked before it's followed. Null when it can't be read.
 */
export async function fetchPublicPage(url: string): Promise<{ finalUrl: string; contentType: string; body: string } | null> {
  const signal = AbortSignal.timeout(PAGE_TIMEOUT_MS);
  let at: ParsedLink | null = parseLink(url);
  for (let hop = 0; hop < PAGE_MAX_HOPS && at; hop++) {
    if (!isPublicHost(at.host) || !(await resolvesPublic(at.host))) return null;
    const res = await fetch(at.href, {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: { 'user-agent': PAGE_AGENT, accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.5', 'accept-language': 'en-US,en;q=0.8' },
    });
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => {});
      at = resolveLocation(at, res.headers.get('location'));
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    return { finalUrl: at.href, contentType: res.headers.get('content-type') ?? '', body: await readCapped(res, PAGE_MAX_BYTES) };
  }
  return null;
}
