// Sign up and sign in: Apple, Google, or a link sent by email.
//
// A guest signs up in place: the identity is linked to the guest's own user, so
// everything they logged stays exactly where it is. If that identity already
// has a Net AI account, they sign in to it instead and the guest's rows move
// over (claim-guest). With no session (Setup's "I already have an account"),
// only an existing Net AI account can be signed in to: an account made just now
// has no profile and is removed at once, because the age check comes before any
// account exists.

import type { EmailOtpType, SupabaseClient } from '@supabase/supabase-js';

import { type AuthRedirect, parseAuthRedirect } from './authRedirect.ts';

export type SignInMethod = 'apple' | 'google' | 'email';
export type SignUpPath = 'converted' | 'claimed';

export type SignInOutcome =
  | { status: 'done'; path: SignUpPath | 'signed_in' }
  | { status: 'email_sent'; email: string }
  | { status: 'cancelled' }
  | { status: 'no_account' }
  | { status: 'failed' };

interface GuestSession {
  userId: string;
  refreshToken: string;
}

type Auth = SupabaseClient['auth'];

export interface SignInDeps {
  auth: Pick<
    Auth,
    | 'getSession'
    | 'linkIdentity'
    | 'signInWithIdToken'
    | 'signInWithOAuth'
    | 'exchangeCodeForSession'
    | 'setSession'
    | 'verifyOtp'
    | 'updateUser'
    | 'signInWithOtp'
    | 'signOut'
  >;
  /** Where Google and email links send the user back (netai://auth/callback). */
  redirectTo: string;
  /** Apple's own sheet: an ID token and the raw nonce it was made with. */
  apple(): Promise<{ token: string; nonce: string } | 'cancelled' | 'unavailable'>;
  /** Opens the browser for Google; the URL it came back on, or null if closed. */
  openAuthSession(url: string): Promise<string | null>;
  /** Sends what the guest still has queued before the session changes. */
  flushGuest(): Promise<void>;
  /** Moves the guest's rows to the account (saved and retried later if it can't now). */
  claimGuest(guestRefreshToken: string): Promise<void>;
  /** After moving to another account: the phone's data follows (outbox, caches, profile). */
  adoptGuest(guestId: string, userId: string): Promise<void>;
  /** Loads and caches the user's profile; false if they have none. Throws if it can't be read. */
  loadProfile(userId: string): Promise<boolean>;
  /** Removes an account that was made just now, before any age check. */
  removeNewAccount(): Promise<void>;
  signedUp(method: SignInMethod, path: SignUpPath): void;
  now(): number;
}

/** An account this new, with no profile, was made by this sign-in. */
export const NEW_ACCOUNT_MS = 10 * 60 * 1000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text: string): boolean {
  return EMAIL.test(text.trim());
}

function errorCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : null;
}

async function currentGuest(deps: SignInDeps): Promise<GuestSession | null> {
  const { data } = await deps.auth.getSession();
  const session = data.session;
  return session && session.user.is_anonymous === true ? { userId: session.user.id, refreshToken: session.refresh_token } : null;
}

/** After a new session: same user (signed up in place), another account (claim), or a returning sign-in. */
async function settle(deps: SignInDeps, guest: GuestSession | null, method: SignInMethod): Promise<SignInOutcome> {
  const { data } = await deps.auth.getSession();
  const session = data.session;
  if (!session || session.user.is_anonymous === true) return { status: 'failed' };
  const userId = session.user.id;

  if (guest && guest.userId === userId) {
    deps.signedUp(method, 'converted');
    return { status: 'done', path: 'converted' };
  }
  if (guest) {
    await deps.claimGuest(guest.refreshToken);
    await deps.adoptGuest(guest.userId, userId);
    deps.signedUp(method, 'claimed');
    return { status: 'done', path: 'claimed' };
  }

  let hasProfile: boolean;
  try {
    hasProfile = await deps.loadProfile(userId);
  } catch {
    return { status: 'failed' };
  }
  if (hasProfile) return { status: 'done', path: 'signed_in' };
  const createdMs = Date.parse(session.user.created_at);
  if (Number.isFinite(createdMs) && deps.now() - createdMs < NEW_ACCOUNT_MS) await deps.removeNewAccount();
  else await deps.auth.signOut({ scope: 'local' });
  return { status: 'no_account' };
}

const exchanges = new Map<string, Promise<boolean>>();

/** Turns a redirect into a session. Each one-time code is exchanged once, however often it arrives. */
async function sessionFromRedirect(deps: SignInDeps, redirect: AuthRedirect): Promise<boolean> {
  if (redirect.code) {
    let exchange = exchanges.get(redirect.code);
    if (!exchange) {
      exchange = deps.auth.exchangeCodeForSession(redirect.code).then(({ error }) => !error, () => false);
      exchanges.set(redirect.code, exchange);
    }
    return exchange;
  }
  if (redirect.accessToken && redirect.refreshToken) {
    const { error } = await deps.auth.setSession({ access_token: redirect.accessToken, refresh_token: redirect.refreshToken });
    return !error;
  }
  if (redirect.tokenHash && redirect.type) {
    const { error } = await deps.auth.verifyOtp({ token_hash: redirect.tokenHash, type: redirect.type as EmailOtpType });
    return !error;
  }
  return false;
}

async function finishRedirect(deps: SignInDeps, redirect: AuthRedirect, guest: GuestSession | null, method: SignInMethod) {
  if (redirect.error || redirect.errorCode) return { status: 'failed' } as const;
  if (!(await sessionFromRedirect(deps, redirect))) return { status: 'failed' } as const;
  return settle(deps, guest, method);
}

export async function continueWithApple(deps: SignInDeps): Promise<SignInOutcome> {
  const apple = await deps.apple();
  if (apple === 'cancelled') return { status: 'cancelled' };
  if (apple === 'unavailable') return { status: 'failed' };
  const credentials = { provider: 'apple' as const, token: apple.token, nonce: apple.nonce };
  const guest = await currentGuest(deps);
  if (guest) {
    const { error } = await deps.auth.linkIdentity(credentials);
    if (!error) return settle(deps, guest, 'apple');
    if (errorCode(error) !== 'identity_already_exists') return { status: 'failed' };
    await deps.flushGuest();
  }
  const { error } = await deps.auth.signInWithIdToken(credentials);
  if (error) return { status: 'failed' };
  return settle(deps, guest, 'apple');
}

export async function continueWithGoogle(deps: SignInDeps): Promise<SignInOutcome> {
  const options = { redirectTo: deps.redirectTo, skipBrowserRedirect: true };
  const guest = await currentGuest(deps);
  if (guest) {
    const { data, error } = await deps.auth.linkIdentity({ provider: 'google', options });
    if (error || !data?.url) return { status: 'failed' };
    const back = await deps.openAuthSession(data.url);
    if (!back) return { status: 'cancelled' };
    const redirect = parseAuthRedirect(back);
    if (redirect.errorCode !== 'identity_already_exists') return finishRedirect(deps, redirect, guest, 'google');
    await deps.flushGuest();
  }
  const { data, error } = await deps.auth.signInWithOAuth({ provider: 'google', options });
  if (error || !data?.url) return { status: 'failed' };
  const back = await deps.openAuthSession(data.url);
  if (!back) return { status: 'cancelled' };
  return finishRedirect(deps, parseAuthRedirect(back), guest, 'google');
}

/** Sends the link. A guest's own new email signs them up in place when they tap it. */
export async function continueWithEmail(deps: SignInDeps, typed: string): Promise<SignInOutcome> {
  const email = typed.trim().toLowerCase();
  if (!isEmail(email)) return { status: 'failed' };
  const guest = await currentGuest(deps);
  if (guest) {
    const { error } = await deps.auth.updateUser({ email }, { emailRedirectTo: deps.redirectTo });
    if (!error) return { status: 'email_sent', email };
    if (errorCode(error) !== 'email_exists') return { status: 'failed' };
  }
  const { error } = await deps.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: deps.redirectTo } });
  if (!error) return { status: 'email_sent', email };
  return errorCode(error) === 'otp_disabled' ? { status: 'no_account' } : { status: 'failed' };
}

/** An email link opened the app (on Android a Google return can also arrive this way). */
export async function completeAuthLink(deps: SignInDeps, url: string, method: SignInMethod = 'email'): Promise<SignInOutcome> {
  const redirect = parseAuthRedirect(url);
  const guest = await currentGuest(deps);
  if (guest) await deps.flushGuest();
  return finishRedirect(deps, redirect, guest, method);
}
