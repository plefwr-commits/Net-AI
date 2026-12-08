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
// Eating out reads one place or one menu photo as one action (Stage 36); past
// the limit, the built-in guide for that kind of place answers instead.
// Recipe from a link reads one link or pasted caption as one action (Stage 38);
// a link that can't be opened costs nothing, and past the limit a page's own
// recipe and numbers are shown when it has them.

export const GUEST_AI_ACTIONS_TOTAL = 3;
export const USER_AI_ACTIONS_PER_DAY = 40;

/** Calls that use up an AI action. */
export const COUNTED_AI_ACTIONS = ['photo_scan', 'swap', 'what_fits', 'meal_ideas', 'workout_ideas', 'coach_chat', 'voice_log', 'eating_out', 'recipe_link'] as const;
export type CountedAiAction = (typeof COUNTED_AI_ACTIONS)[number];

export type AiLimitScope = 'guest_lifetime' | 'user_daily';

export interface AiLimitPolicy {
  scope: AiLimitScope;
  limit: number;
}

export function aiLimitPolicy(isGuest: boolean): AiLimitPolicy {
  return isGuest
    ? { scope: 'guest_lifetime', limit: GUEST_AI_ACTIONS_TOTAL }
    : { scope: 'user_daily', limit: USER_AI_ACTIONS_PER_DAY };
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

export function canUseAiAction(rows: readonly AiUsageRow[], isGuest: boolean, today: string): boolean {
  const policy = aiLimitPolicy(isGuest);
  return aiActionsUsed(rows, policy, today) < policy.limit;
}

/** Which message the app shows when a limit is hit. */
export function limitMessageKey(scope: AiLimitScope): 'guestLimit' | 'dailyLimit' {
  return scope === 'guest_lifetime' ? 'guestLimit' : 'dailyLimit';
}
