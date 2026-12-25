// AI action limits. Enforced in the Edge Functions (reserve before the Claude
// call, release if it fails), never in the app.
//
// Guests: 3 AI actions per install, all kinds combined.
// Signed-in users: 40 per day (user's local date).
// Search and barcode are never AI actions. Recipe taps are part of their swap.
// A meal ideas deck (five ideas, recipes included) is one action, and so is a
// set of three workout ideas (Stage 20). Each message to Ask Coach is one
// (Stage 32); past the limit, the phone's built-in coach answers instead.
// Talk to log reads one thing said as one action (Stage 34); past the limit,
// the phone looks each food up in the food list instead.
// Menu Scan reads one to three photos of a menu as one action; photos that can't
// be read cost nothing.
// Eating out reads one place as one action (Stage 36); past
// the limit, the built-in guide for that kind of place answers instead.
// Recipe from a link reads one link or pasted caption as one action (Stage 38);
// a link that can't be opened costs nothing, and past the limit a page's own
// recipe and numbers are shown when it has them.
//
// Stage 50, Net AI Plus: Plus keeps 40 a day, for guests too. Once Plus is
// live (the PLUS_LIVE Supabase secret is "true"), people on the free plan get
// 5 a day, enough to photo-log three meals and ask Coach twice. Until then
// everyone signed in keeps 40, so nothing changes before the stores are ready.

export const GUEST_AI_ACTIONS_TOTAL = 3;
export const USER_AI_ACTIONS_PER_DAY = 40;
export const FREE_AI_ACTIONS_PER_DAY = 5;

/** 'open' until Plus is live, then 'free' or 'plus'. */
export type AiPlan = 'open' | 'free' | 'plus';

/** Calls that use up an AI action. */
export const COUNTED_AI_ACTIONS = ['photo_scan', 'swap', 'what_fits', 'meal_ideas', 'workout_ideas', 'coach_chat', 'voice_log', 'eating_out', 'recipe_link', 'menu_scan'] as const;
export type CountedAiAction = (typeof COUNTED_AI_ACTIONS)[number];

export type AiLimitScope = 'guest_lifetime' | 'user_daily' | 'free_daily';

export const AI_LIMIT_SCOPES: readonly AiLimitScope[] = ['guest_lifetime', 'user_daily', 'free_daily'];

export function isAiLimitScope(x: unknown): x is AiLimitScope {
  return typeof x === 'string' && (AI_LIMIT_SCOPES as readonly string[]).includes(x);
}

export interface AiLimitPolicy {
  scope: AiLimitScope;
  limit: number;
}

export function aiLimitPolicy(isGuest: boolean, plan: AiPlan = 'open'): AiLimitPolicy {
  if (plan === 'plus') return { scope: 'user_daily', limit: USER_AI_ACTIONS_PER_DAY };
  if (isGuest) return { scope: 'guest_lifetime', limit: GUEST_AI_ACTIONS_TOTAL };
  if (plan === 'free') return { scope: 'free_daily', limit: FREE_AI_ACTIONS_PER_DAY };
  return { scope: 'user_daily', limit: USER_AI_ACTIONS_PER_DAY };
}

/** How the database counts a scope: every row ever, or today's (reserve_ai_action knows these two). */
export function countingScope(scope: AiLimitScope): 'guest_lifetime' | 'user_daily' {
  return scope === 'guest_lifetime' ? 'guest_lifetime' : 'user_daily';
}

export interface AiUsageRow {
  usageDate: string;
  count: number;
}

/** Actions already used under a policy: every row for guests, today's row otherwise. */
export function aiActionsUsed(rows: readonly AiUsageRow[], policy: AiLimitPolicy, today: string): number {
  return rows
    .filter((r) => policy.scope === 'guest_lifetime' || r.usageDate === today)
    .reduce((sum, r) => sum + r.count, 0);
}

export function canUseAiAction(rows: readonly AiUsageRow[], isGuest: boolean, today: string, plan: AiPlan = 'open'): boolean {
  const policy = aiLimitPolicy(isGuest, plan);
  return aiActionsUsed(rows, policy, today) < policy.limit;
}

/** Which message the app shows when a limit is hit. */
export function limitMessageKey(scope: AiLimitScope): 'guestLimit' | 'dailyLimit' | 'freeLimit' {
  return scope === 'guest_lifetime' ? 'guestLimit' : scope === 'free_daily' ? 'freeLimit' : 'dailyLimit';
}
