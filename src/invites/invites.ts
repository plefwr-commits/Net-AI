// Stage 57: invite friends on the phone. The server keeps everything
// (invite_snapshot, redeem_invite, start_plus_gift); this holds the latest
// answer, opens a friend's code, starts a month that waits, and shares the
// code. A code opened from a link before setup waits on the phone (pending)
// until the account exists. The last answer is kept on the phone too, so a
// month from a friend still counts as Plus after the app restarts.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { useEffect } from 'react';
import { Share } from 'react-native';

import {
  giftedUntil,
  inviteLink,
  type InviteSnapshot,
  isInviteCode,
  normalizeInviteCode,
  parseInviteSnapshot,
  type PlusGift,
  type RedeemError,
  redeemErrorOf,
  spacedCode,
} from '@core/invites.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId, sessionStore } from '@/auth/session.ts';
import { config } from '@/config.ts';
import { copy } from '@/copy/en-US.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { createStore, useStore } from '@/state/store.ts';

const PENDING_KEY = 'net-ai/invites/pending/v1';
const cacheKey = (userId: string) => `net-ai/invites/v1/${userId}`;
/** A code from a link waits this long for setup to finish. */
const PENDING_MS = 7 * 86_400_000;

export interface InviteState {
  userId: string | null;
  /** 'soon': the server has no invites yet (its database update hasn't run). */
  status: 'idle' | 'loading' | 'ready' | 'error' | 'soon';
  snapshot: InviteSnapshot | null;
  busy: 'redeem' | 'start' | null;
}

const EMPTY: InviteState = { userId: null, status: 'idle', snapshot: null, busy: null };
export const inviteStore = createStore<InviteState>(EMPTY);

export type RedeemResult = { kind: 'opened'; snapshot: InviteSnapshot } | { kind: 'error'; error: RedeemError };

function took(userId: string, raw: unknown): InviteSnapshot | null {
  const snapshot = parseInviteSnapshot(raw);
  if (snapshot && currentUserId() === userId) {
    inviteStore.set((s) => ({ ...s, userId, status: 'ready', snapshot }));
    void AsyncStorage.setItem(cacheKey(userId), JSON.stringify(raw)).catch(() => {});
  }
  return snapshot;
}

/** At app start: the last answer kept on the phone (nothing is fetched). */
export async function restoreInvites(): Promise<void> {
  const userId = currentUserId();
  if (!userId || inviteStore.get().userId === userId) return;
  try {
    const raw = await AsyncStorage.getItem(cacheKey(userId));
    const snapshot = raw ? parseInviteSnapshot(JSON.parse(raw)) : null;
    if (snapshot && currentUserId() === userId && inviteStore.get().userId !== userId) inviteStore.set({ ...EMPTY, userId, snapshot });
  } catch {
    // Nothing kept: the invite screen loads it.
  }
}

let loading: Promise<void> | null = null;

/** Loads the invites of whoever is signed in (once; `force` loads again). */
export function loadInvites(force = false): Promise<void> {
  const userId = currentUserId();
  if (!userId) return Promise.resolve();
  const state = inviteStore.get();
  if (!force && state.userId === userId && (state.status === 'ready' || state.status === 'loading')) return loading ?? Promise.resolve();
  loading ??= (async () => {
    inviteStore.set((s) => (s.userId === userId ? { ...s, status: s.snapshot ? s.status : 'loading' } : { ...EMPTY, userId, status: 'loading' }));
    try {
      const { data, error } = await getSupabase().rpc('invite_snapshot');
      // PostgREST's "no such function": trying again can't help, so nothing offers to.
      if (error?.code === 'PGRST202') {
        if (currentUserId() === userId) inviteStore.set((s) => ({ ...s, userId, status: s.snapshot ? 'ready' : 'soon' }));
        return;
      }
      if (error || !took(userId, data)) throw new Error(error?.message ?? 'bad snapshot');
    } catch {
      if (currentUserId() === userId) inviteStore.set((s) => ({ ...s, userId, status: s.snapshot ? 'ready' : 'error' }));
    }
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** The invites of whoever is signed in, loading them the first time. */
export function useInvites(): InviteState {
  const state = useStore(inviteStore);
  const userId = currentUserId();
  useEffect(() => {
    void loadInvites();
  }, [userId]);
  return state.userId === userId ? state : EMPTY;
}

/** Opens a friend's code: a month of Plus starts now. */
export async function redeemInvite(raw: string, from: string): Promise<RedeemResult> {
  const userId = currentUserId();
  const code = normalizeInviteCode(raw);
  if (!userId) return { kind: 'error', error: 'offline' };
  if (!isInviteCode(code)) return { kind: 'error', error: 'invite_not_found' };
  if (inviteStore.get().busy) return { kind: 'error', error: 'offline' };
  inviteStore.set((s) => ({ ...s, busy: 'redeem' }));
  try {
    const { data, error } = await getSupabase().rpc('redeem_invite', { p_code: code });
    if (error) return { kind: 'error', error: redeemErrorOf(error.message) };
    const snapshot = took(userId, data);
    if (!snapshot) return { kind: 'error', error: 'offline' };
    track('invite_redeemed', { from });
    await clearPendingInvite();
    return { kind: 'opened', snapshot };
  } catch {
    return { kind: 'error', error: 'offline' };
  } finally {
    inviteStore.set((s) => ({ ...s, busy: null }));
  }
}

/** Starts a month that was waiting. It begins when any month already running ends. */
export async function startGift(gift: PlusGift): Promise<boolean> {
  const userId = currentUserId();
  if (!userId || inviteStore.get().busy) return false;
  inviteStore.set((s) => ({ ...s, busy: 'start' }));
  try {
    const { data, error } = await getSupabase().rpc('start_plus_gift', { p_id: gift.id });
    if (error || !took(userId, data)) return false;
    track('plus_gift_started', { reason: gift.reason });
    return true;
  } catch {
    return false;
  } finally {
    inviteStore.set((s) => ({ ...s, busy: null }));
  }
}

export function inviteShareMessage(code: string): string {
  return copy.invites.shareMessage(spacedCode(code), inviteLink(config.inviteUrl, code));
}

/** The share sheet with the code and the link. */
export async function shareInvite(code: string): Promise<void> {
  try {
    const result = await Share.share({ message: inviteShareMessage(code) });
    if (result.action !== Share.dismissedAction) track('invite_shared', { how: 'share' });
  } catch {
    // Nothing to share with: the code is still on screen.
  }
}

export async function copyInviteCode(code: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(code);
    track('invite_shared', { how: 'copy' });
    return true;
  } catch {
    return false;
  }
}

/** Until when a month from an invite keeps Plus on (null when none is running). */
export function giftedPlusUntil(nowMs: number = Date.now()): number | null {
  const state = inviteStore.get();
  if (!state.snapshot || state.userId === null || state.userId !== currentUserId()) return null;
  return giftedUntil(state.snapshot.gifts, nowMs);
}

// ------------------------------------------------------------ a code from a link

/** Keeps a friend's code from a link until setup is done. */
export async function setPendingInvite(raw: string): Promise<void> {
  const code = normalizeInviteCode(raw);
  if (!isInviteCode(code)) return;
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ code, at: Date.now() })).catch(() => {});
}

/** The code waiting from a link, if it's still fresh. */
export async function pendingInvite(nowMs: number = Date.now()): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    const v = raw ? (JSON.parse(raw) as { code?: unknown; at?: unknown }) : null;
    if (typeof v?.code !== 'string' || typeof v.at !== 'number' || !isInviteCode(v.code) || nowMs - v.at > PENDING_MS) return null;
    return v.code;
  } catch {
    return null;
  }
}

export async function clearPendingInvite(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_KEY).catch(() => {});
}

/** Whether someone is signed in (a guest counts) and can open a code now. */
export function signedIn(): boolean {
  return sessionStore.get().status === 'ready' && currentUserId() !== null;
}

/** Sign out and Delete account. */
export async function clearInvites(userId: string | null, options: { erase: boolean }): Promise<void> {
  inviteStore.set(EMPTY);
  loading = null;
  if (options.erase) {
    await clearPendingInvite();
    if (userId) await AsyncStorage.removeItem(cacheKey(userId)).catch(() => {});
  }
}
