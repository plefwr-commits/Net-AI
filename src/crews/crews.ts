// Friend crews on the phone (Stage 30). The crew lives on the server (one
// call each: crew_snapshot, create_crew, join_crew, leave_crew, send_cheer,
// push_crew_status). The phone remembers, per user, whether it's in a crew (so
// Home only asks when it is) and when it last showed the cheers sent to you.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { type CheerKind, type CrewCheer, type CrewSnapshot, type CrewStatus, crewStatusRow, newCheersFor, parseCrewSnapshot } from '@core/crews.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { createStore, useStore } from '@/state/store.ts';

const KEY = 'net-ai/crew/v1';

export type CrewError = 'crew_not_found' | 'crew_full' | 'already_in_crew' | 'offline';

export interface CrewState {
  userId: string | null;
  /** From this phone's memory until the server answers. */
  inCrew: boolean;
  status: 'idle' | 'loading' | 'ready' | 'error';
  snapshot: CrewSnapshot | null;
  /** The newest cheer to you already shown (ISO), null before the first look. */
  cheersSeenAt: string | null;
  loadedAt: number;
}

const EMPTY: CrewState = { userId: null, inCrew: false, status: 'idle', snapshot: null, cheersSeenAt: null, loadedAt: 0 };
export const crewStore = createStore<CrewState>(EMPTY);
/** Cheers to celebrate on Home, newest first. */
export const crewCheerStore = createStore<CrewCheer[]>([]);

export function useCrew(): CrewState {
  return useStore(crewStore);
}

async function remember(userId: string, inCrew: boolean, cheersSeenAt: string | null): Promise<void> {
  await AsyncStorage.setItem(`${KEY}/${userId}`, JSON.stringify({ inCrew, cheersSeenAt })).catch(() => {});
}

/** Reads what this phone remembers for the signed-in user. */
export async function loadCrewMemory(): Promise<void> {
  const userId = currentUserId();
  if (!userId || crewStore.get().userId === userId) return;
  let inCrew = false;
  let cheersSeenAt: string | null = null;
  try {
    const raw = await AsyncStorage.getItem(`${KEY}/${userId}`);
    const v = raw ? (JSON.parse(raw) as { inCrew?: unknown; cheersSeenAt?: unknown }) : null;
    inCrew = v?.inCrew === true;
    cheersSeenAt = typeof v?.cheersSeenAt === 'string' ? v.cheersSeenAt : null;
  } catch {
    // start over
  }
  crewStore.set({ ...EMPTY, userId, inCrew, cheersSeenAt });
}

function errorOf(message: string | undefined): CrewError {
  if (message?.includes('crew_not_found')) return 'crew_not_found';
  if (message?.includes('crew_full')) return 'crew_full';
  if (message?.includes('already_in_crew')) return 'already_in_crew';
  return 'offline';
}

/** Takes the server's view; new cheers to you go to Home's celebration (not on the first look ever). */
async function took(userId: string, raw: unknown): Promise<CrewSnapshot | null> {
  const parsed = parseCrewSnapshot(raw);
  // My own row: this phone's day is the freshest there is.
  const snapshot = parsed && myLast && myLast.userId === userId ? { ...parsed, members: parsed.members.map((m) => (m.userId === parsed.me ? { ...m, status: myLast!.status } : m)) } : parsed;
  const prev = crewStore.get();
  let seenAt = prev.userId === userId ? prev.cheersSeenAt : null;
  if (snapshot) {
    const fresh = newCheersFor(snapshot, seenAt);
    const newest = snapshot.cheers.filter((c) => c.toUser === snapshot.me).reduce<string | null>((n, c) => (n === null || c.createdAt > n ? c.createdAt : n), seenAt);
    if (seenAt !== null && fresh.length > 0) crewCheerStore.set(fresh);
    seenAt = newest ?? new Date(0).toISOString();
  }
  crewStore.set({ userId, inCrew: snapshot !== null, status: 'ready', snapshot, cheersSeenAt: seenAt, loadedAt: Date.now() });
  await remember(userId, snapshot !== null, seenAt);
  return snapshot;
}

/** Asks the server for the crew. */
export async function refreshCrew(): Promise<void> {
  const userId = currentUserId();
  if (!userId) return;
  await loadCrewMemory();
  crewStore.set((s) => ({ ...s, status: s.snapshot ? s.status : 'loading' }));
  try {
    const { data, error } = await getSupabase().rpc('crew_snapshot');
    if (error) throw new Error(error.message);
    await took(userId, data);
  } catch {
    crewStore.set((s) => ({ ...s, status: 'error' }));
  }
}

export async function createCrew(name: string, displayName: string): Promise<CrewError | null> {
  const userId = currentUserId();
  if (!userId) return 'offline';
  try {
    const { data, error } = await getSupabase().rpc('create_crew', { p_name: name, p_display_name: displayName });
    if (error) return errorOf(error.message);
    await took(userId, data);
    track('crew_created');
    return null;
  } catch {
    return 'offline';
  }
}

export async function joinCrew(code: string, displayName: string): Promise<CrewError | null> {
  const userId = currentUserId();
  if (!userId) return 'offline';
  try {
    const { data, error } = await getSupabase().rpc('join_crew', { p_code: code, p_display_name: displayName });
    if (error) return errorOf(error.message);
    const snap = await took(userId, data);
    track('crew_joined', { members: snap?.members.length ?? 0 });
    return null;
  } catch {
    return 'offline';
  }
}

export async function leaveCrew(): Promise<boolean> {
  const userId = currentUserId();
  if (!userId) return false;
  try {
    const { error } = await getSupabase().rpc('leave_crew');
    if (error) return false;
    lastPushed = null;
    myLast = null;
    await took(userId, null);
    track('crew_left');
    return true;
  } catch {
    return false;
  }
}

/** Sends a cheer, shown as sent right away (and taken back if it fails). */
export async function sendCheer(to: string, kind: CheerKind, day: LocalDate): Promise<boolean> {
  const state = crewStore.get();
  const snap = state.snapshot;
  if (!snap) return false;
  const cheer: CrewCheer = { fromUser: snap.me, toUser: to, kind, day, createdAt: new Date().toISOString() };
  const withCheer = (s: CrewState): CrewState => (s.snapshot ? { ...s, snapshot: { ...s.snapshot, cheers: [cheer, ...s.snapshot.cheers] } } : s);
  crewStore.set(withCheer);
  try {
    const { error } = await getSupabase().rpc('send_cheer', { p_to: to, p_kind: kind, p_day: day });
    if (error) throw new Error(error.message);
    track('crew_cheer_sent', { kind });
    return true;
  } catch {
    crewStore.set((s) => (s.snapshot ? { ...s, snapshot: { ...s.snapshot, cheers: s.snapshot.cheers.filter((c) => c !== cheer) } } : s));
    return false;
  }
}

let lastPushed: string | null = null;
let myLast: { userId: string; status: CrewStatus } | null = null;

/** Shares this phone's day with the crew, when it changed. */
export async function pushCrewStatus(status: CrewStatus): Promise<void> {
  const state = crewStore.get();
  if (!state.inCrew || state.userId !== currentUserId()) return;
  const row = crewStatusRow(status);
  const key = `${state.userId}:${JSON.stringify(row)}`;
  if (key === lastPushed) return;
  lastPushed = key;
  try {
    const { error } = await getSupabase().rpc('push_crew_status', { p_status: row });
    if (error) throw new Error(error.message);
    if (state.userId) myLast = { userId: state.userId, status };
    // Show my own day at once in the crew view.
    crewStore.set((s) =>
      s.snapshot ? { ...s, snapshot: { ...s.snapshot, members: s.snapshot.members.map((m) => (m.userId === s.snapshot!.me ? { ...m, status } : m)) } } : s,
    );
  } catch {
    lastPushed = null;
  }
}

export async function clearCrewState(userId: string | null, options: { erase: boolean }): Promise<void> {
  crewStore.set(EMPTY);
  crewCheerStore.set([]);
  lastPushed = null;
  myLast = null;
  if (userId && options.erase) await AsyncStorage.removeItem(`${KEY}/${userId}`).catch(() => {});
}
