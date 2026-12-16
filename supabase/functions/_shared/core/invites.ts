// Stage 57: invite friends. Give a month of Plus, get a month.
//
// Every account has a private code. A friend who opens it in their first 2
// weeks gets a month of Plus right away. Once that friend has logged a meal on
// 3 different days, the person who invited them gets a month too (up to 6 in
// all), kept until they start it. Logging is all that counts, never how much
// was eaten. The server decides everything (invite_snapshot, redeem_invite,
// start_plus_gift); this reads what it sends and works out what to show.

import { CREW_CODE_ALPHABET, CREW_CODE_LENGTH, normalizeCode } from './crews.ts';

/** Same alphabet as crew codes: no 0/O or 1/I, so a code read out loud can't be misheard. */
export const INVITE_CODE_LENGTH = CREW_CODE_LENGTH;
export const INVITE_CODE_ALPHABET = CREW_CODE_ALPHABET;
/** Days with a meal that make a friend "got going". */
export const INVITE_GOING_DAYS = 3;
/** Each month given is this many days. */
export const INVITE_GIFT_DAYS = 30;
/** Months someone can earn by inviting, in all. */
export const INVITE_MAX_REWARDS = 6;
/** A friend's code can be opened in an account's first 2 weeks. */
export const INVITE_REDEEM_DAYS = 14;

export type GiftReason = 'friend' | 'reward';

export interface PlusGift {
  id: number;
  reason: GiftReason;
  days: number;
  grantedAt: string;
  /** Null while it waits to be started. */
  startsAtMs: number | null;
  endsAtMs: number | null;
}

export interface InviteFriend {
  joinedAt: string;
  /** Days with a meal so far, 0 to 3. */
  days: number;
  gotGoingAt: string | null;
}

export interface InviteSnapshot {
  /** Null for a guest (a code needs an account to stay theirs). */
  code: string | null;
  friends: InviteFriend[];
  gifts: PlusGift[];
  /** When they opened a friend's code, if they did. */
  invitedAt: string | null;
  canRedeem: boolean;
}

export const REDEEM_ERRORS = ['invite_not_found', 'own_code', 'already_redeemed', 'not_allowed', 'too_late', 'offline'] as const;
export type RedeemError = (typeof REDEEM_ERRORS)[number];

/** Upper case, letters and digits from the code alphabet only, at most 6. */
export function normalizeInviteCode(raw: string): string {
  return normalizeCode(raw);
}

export function isInviteCode(code: string): boolean {
  return code.length === INVITE_CODE_LENGTH && normalizeInviteCode(code) === code;
}

/** "K7Q2MX" -> "K7Q 2MX", easier to read out. */
export function spacedCode(code: string): string {
  return code.length === INVITE_CODE_LENGTH ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/** The link a friend opens: the web link's invite page with the code. */
export function inviteLink(base: string, code: string): string {
  return `${base.endsWith('/') ? base : `${base}/`}${code}`;
}

/** Which of the server's refusals this is (anything else is a connection problem). */
export function redeemErrorOf(message: string | undefined): RedeemError {
  return REDEEM_ERRORS.find((e) => e !== 'offline' && message?.includes(e) === true) ?? 'offline';
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const time = (v: unknown): number | null => {
  const s = str(v);
  if (s === null) return null;
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
};

function parseGift(raw: unknown): PlusGift | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const g = raw as Record<string, unknown>;
  const id = typeof g.id === 'number' ? g.id : Number(g.id);
  const reason = g.reason === 'friend' || g.reason === 'reward' ? g.reason : null;
  const grantedAt = str(g.granted_at);
  if (!Number.isFinite(id) || reason === null || grantedAt === null) return null;
  const startsAtMs = time(g.starts_at);
  const endsAtMs = time(g.ends_at);
  const days = typeof g.days === 'number' && g.days > 0 ? Math.round(g.days) : INVITE_GIFT_DAYS;
  // Started gifts have both ends; anything else waits.
  return startsAtMs !== null && endsAtMs !== null && endsAtMs > startsAtMs
    ? { id, reason, days, grantedAt, startsAtMs, endsAtMs }
    : { id, reason, days, grantedAt, startsAtMs: null, endsAtMs: null };
}

function parseFriend(raw: unknown): InviteFriend | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const f = raw as Record<string, unknown>;
  const joinedAt = str(f.joined_at);
  if (joinedAt === null) return null;
  const gotGoingAt = str(f.got_going_at);
  const days = typeof f.days === 'number' && Number.isFinite(f.days) ? Math.max(0, Math.min(INVITE_GOING_DAYS, Math.round(f.days))) : 0;
  return { joinedAt, days: gotGoingAt ? INVITE_GOING_DAYS : days, gotGoingAt };
}

export function parseInviteSnapshot(raw: unknown): InviteSnapshot | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  const code = str(v.code);
  const list = <T>(x: unknown, parse: (r: unknown) => T | null): T[] => (Array.isArray(x) ? x.map(parse).filter((r): r is T => r !== null) : []);
  return {
    code: code !== null && isInviteCode(code) ? code : null,
    friends: list(v.friends, parseFriend),
    gifts: list(v.gifts, parseGift),
    invitedAt: str(v.invited_at),
    canRedeem: v.can_redeem === true,
  };
}

/** Months earned by inviting so far (0 to 6). */
export function rewardsEarned(snapshot: InviteSnapshot): number {
  return Math.min(INVITE_MAX_REWARDS, snapshot.gifts.filter((g) => g.reason === 'reward').length);
}

/** Friends who got going. */
export function friendsGoing(snapshot: InviteSnapshot): number {
  return snapshot.friends.filter((f) => f.gotGoingAt !== null).length;
}

/** Months waiting to be started, oldest first. */
export function waitingGifts(snapshot: InviteSnapshot): PlusGift[] {
  return snapshot.gifts.filter((g) => g.startsAtMs === null).sort((a, b) => a.id - b.id);
}

/** A given month running right now. */
export function runningGift(gifts: readonly PlusGift[], nowMs: number): PlusGift | null {
  return gifts.find((g) => g.startsAtMs !== null && g.endsAtMs !== null && g.startsAtMs <= nowMs && g.endsAtMs > nowMs) ?? null;
}

/**
 * Until when given months keep Plus on without a break (months started one
 * after another add up), or null when none is running.
 */
export function giftedUntil(gifts: readonly PlusGift[], nowMs: number): number | null {
  if (!runningGift(gifts, nowMs)) return null;
  const started = gifts.filter((g) => g.startsAtMs !== null && g.endsAtMs !== null).sort((a, b) => (a.startsAtMs ?? 0) - (b.startsAtMs ?? 0));
  let until = nowMs;
  for (const g of started) {
    if ((g.startsAtMs ?? 0) <= until && (g.endsAtMs ?? 0) > until) until = g.endsAtMs ?? until;
  }
  return until > nowMs ? until : null;
}

/** Months earned that this phone hasn't celebrated yet, by gift id. */
export function newRewards(snapshot: InviteSnapshot, seen: readonly number[]): PlusGift[] {
  return snapshot.gifts.filter((g) => g.reason === 'reward' && !seen.includes(g.id));
}
