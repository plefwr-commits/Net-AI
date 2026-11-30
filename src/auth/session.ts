// Who is using the app: nobody yet, a guest (Supabase anonymous user) or a
// signed-in user. Guests are only created after the age check passes.

import type { Session } from '@supabase/supabase-js';

import { getSupabase } from '@/lib/supabase.ts';
import { createStore, useStore } from '@/state/store.ts';

export interface SessionState {
  status: 'loading' | 'none' | 'ready';
  userId: string | null;
  isGuest: boolean;
  /** The signed-in account's email, when it has one (shown in Settings). */
  email?: string | null;
}

export const sessionStore = createStore<SessionState>({ status: 'loading', userId: null, isGuest: false });

export function currentUserId(): string | null {
  return sessionStore.get().userId;
}

export function useSession(): SessionState {
  return useStore(sessionStore);
}

function fromSession(session: Session | null): SessionState {
  if (!session) return { status: 'none', userId: null, isGuest: false };
  return { status: 'ready', userId: session.user.id, isGuest: session.user.is_anonymous === true, email: session.user.email ?? null };
}

let listening = false;

/** Restores the saved session and keeps the store in sync with auth changes. */
export async function restoreSession(): Promise<SessionState> {
  const supabase = getSupabase();
  if (!listening) {
    listening = true;
    supabase.auth.onAuthStateChange((_event, session) => sessionStore.set(fromSession(session)));
  }
  const { data } = await supabase.auth.getSession();
  const state = fromSession(data.session);
  sessionStore.set(state);
  return state;
}

/**
 * Makes sure a user exists, creating an anonymous guest if needed. Only called
 * after the age check has passed.
 */
export async function ensureGuest(): Promise<SessionState> {
  const existing = sessionStore.get();
  if (existing.status === 'ready') return existing;
  const { data, error } = await getSupabase().auth.signInAnonymously();
  if (error || !data.session) throw new Error(error?.message ?? 'Could not start a guest session');
  const state = fromSession(data.session);
  sessionStore.set(state);
  return state;
}
