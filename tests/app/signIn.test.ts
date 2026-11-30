import { parseAuthRedirect } from '@/auth/authRedirect.ts';
import {
  completeAuthLink,
  continueWithApple,
  continueWithEmail,
  continueWithGoogle,
  NEW_ACCOUNT_MS,
  type SignInDeps,
} from '@/auth/signIn.ts';

const NOW = Date.parse('2026-11-30T18:00:00Z');
const GUEST = { id: 'guest-1', is_anonymous: true, created_at: '2026-11-20T10:00:00Z' };
const ACCOUNT = { id: 'user-1', is_anonymous: false, created_at: '2026-01-05T10:00:00Z' };
const CONVERTED = { ...GUEST, is_anonymous: false };
const BRAND_NEW = { id: 'user-new', is_anonymous: false, created_at: new Date(NOW - 60_000).toISOString() };

type User = { id: string; is_anonymous: boolean; created_at: string };
const sessionFor = (user: User, refresh = `${user.id}-refresh`) => ({ user, refresh_token: refresh, access_token: 'at' });
const authError = (code: string) => ({ code, message: code, status: 422 });

/** A fake Supabase auth whose session changes the way the real one does. */
function fakeAuth(start: User | null, script: Partial<Record<string, (...args: never[]) => unknown>> = {}) {
  let session: ReturnType<typeof sessionFor> | null = start ? sessionFor(start) : null;
  const become = (user: User) => {
    session = sessionFor(user);
  };
  const auth = {
    getSession: jest.fn(async () => ({ data: { session }, error: null })),
    linkIdentity: jest.fn(async () => ({ data: {}, error: null })),
    signInWithIdToken: jest.fn(async () => ({ data: {}, error: null })),
    signInWithOAuth: jest.fn(async () => ({ data: { url: 'https://auth/google' }, error: null })),
    exchangeCodeForSession: jest.fn(async () => ({ data: {}, error: null })),
    setSession: jest.fn(async () => ({ data: {}, error: null })),
    verifyOtp: jest.fn(async () => ({ data: {}, error: null })),
    updateUser: jest.fn(async () => ({ data: {}, error: null })),
    signInWithOtp: jest.fn(async () => ({ data: {}, error: null })),
    signOut: jest.fn(async () => {
      session = null;
      return { error: null };
    }),
  };
  for (const [name, impl] of Object.entries(script)) (auth as Record<string, jest.Mock>)[name].mockImplementation(impl as never);
  return { auth, become };
}

function makeDeps(auth: ReturnType<typeof fakeAuth>['auth'], over: Partial<SignInDeps> = {}) {
  const calls: string[] = [];
  const deps: SignInDeps = {
    auth: auth as unknown as SignInDeps['auth'],
    redirectTo: 'netai://auth/callback',
    apple: async () => ({ token: 'apple-id-token', nonce: 'raw-nonce' }),
    openAuthSession: async () => 'netai://auth/callback?code=code-1',
    flushGuest: async () => {
      calls.push('flushGuest');
    },
    claimGuest: async (token) => {
      calls.push(`claim:${token}`);
    },
    adoptGuest: async (guest, user) => {
      calls.push(`adopt:${guest}->${user}`);
    },
    loadProfile: async (id) => {
      calls.push(`loadProfile:${id}`);
      return id === 'user-1';
    },
    removeNewAccount: async () => {
      calls.push('removeNewAccount');
    },
    signedUp: (method, path) => {
      calls.push(`signedUp:${method}:${path}`);
    },
    now: () => NOW,
    ...over,
  };
  return { deps, calls };
}

describe('Apple', () => {
  it('signs a guest up in place: same user, nothing moves', async () => {
    const { auth, become } = fakeAuth(GUEST, { linkIdentity: async () => (become(CONVERTED), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'done', path: 'converted' });
    expect(auth.linkIdentity).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-id-token', nonce: 'raw-nonce' });
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
    expect(calls).toEqual(['signedUp:apple:converted']);
  });

  it("moves a guest's rows when the Apple ID already has an account", async () => {
    const { auth, become } = fakeAuth(GUEST, {
      linkIdentity: async () => ({ data: {}, error: authError('identity_already_exists') }),
      signInWithIdToken: async () => (become(ACCOUNT), { data: {}, error: null }),
    });
    const { deps, calls } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'done', path: 'claimed' });
    // Queued changes go out before the session changes; the guest's own token proves the move.
    expect(calls).toEqual(['flushGuest', 'claim:guest-1-refresh', 'adopt:guest-1->user-1', 'signedUp:apple:claimed']);
  });

  it('does nothing when the sheet is cancelled', async () => {
    const { auth } = fakeAuth(GUEST);
    const { deps, calls } = makeDeps(auth, { apple: async () => 'cancelled' });
    expect(await continueWithApple(deps)).toEqual({ status: 'cancelled' });
    expect(auth.linkIdentity).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('fails without switching accounts on any other link error', async () => {
    const { auth } = fakeAuth(GUEST, { linkIdentity: async () => ({ data: {}, error: authError('manual_linking_disabled') }) });
    const { deps } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'failed' });
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('signs a returning user in to their account', async () => {
    const { auth, become } = fakeAuth(null, { signInWithIdToken: async () => (become(ACCOUNT), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'done', path: 'signed_in' });
    expect(calls).toEqual(['loadProfile:user-1']); // not a sign-up
  });

  it('removes an account made by a returning sign-in, since no age check came first', async () => {
    const { auth, become } = fakeAuth(null, { signInWithIdToken: async () => (become(BRAND_NEW), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'no_account' });
    expect(calls).toEqual(['loadProfile:user-new', 'removeNewAccount']);
  });

  it('never removes an older account, even with no profile', async () => {
    const old = { ...BRAND_NEW, created_at: new Date(NOW - NEW_ACCOUNT_MS - 1).toISOString() };
    const { auth, become } = fakeAuth(null, { signInWithIdToken: async () => (become(old), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await continueWithApple(deps)).toEqual({ status: 'no_account' });
    expect(calls).not.toContain('removeNewAccount');
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it("fails (and removes nothing) when the profile can't be read", async () => {
    const { auth, become } = fakeAuth(null, { signInWithIdToken: async () => (become(BRAND_NEW), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth, {
      loadProfile: async () => {
        throw new Error('offline');
      },
    });
    expect(await continueWithApple(deps)).toEqual({ status: 'failed' });
    expect(calls).not.toContain('removeNewAccount');
  });
});

describe('Google', () => {
  it('links Google to the guest through the browser and exchanges the code', async () => {
    const { auth, become } = fakeAuth(GUEST, {
      linkIdentity: async () => ({ data: { url: 'https://auth/link-google' }, error: null }),
      exchangeCodeForSession: async () => (become(CONVERTED), { data: {}, error: null }),
    });
    const opened: string[] = [];
    const { deps, calls } = makeDeps(auth, {
      openAuthSession: async (url) => (opened.push(url), 'netai://auth/callback?code=link-code'),
    });
    expect(await continueWithGoogle(deps)).toEqual({ status: 'done', path: 'converted' });
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'netai://auth/callback', skipBrowserRedirect: true },
    });
    expect(opened).toEqual(['https://auth/link-google']);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('link-code');
    expect(calls).toEqual(['signedUp:google:converted']);
  });

  it('signs in to the existing account when Google is already taken, then moves the guest rows', async () => {
    const { auth, become } = fakeAuth(GUEST, {
      linkIdentity: async () => ({ data: { url: 'https://auth/link-google' }, error: null }),
      exchangeCodeForSession: async () => (become(ACCOUNT), { data: {}, error: null }),
    });
    const returns = [
      'netai://auth/callback?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked',
      'netai://auth/callback?code=signin-code',
    ];
    const { deps, calls } = makeDeps(auth, { openAuthSession: async () => returns.shift() ?? null });
    expect(await continueWithGoogle(deps)).toEqual({ status: 'done', path: 'claimed' });
    expect(auth.signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('signin-code');
    expect(calls).toEqual(['flushGuest', 'claim:guest-1-refresh', 'adopt:guest-1->user-1', 'signedUp:google:claimed']);
  });

  it('treats a closed browser as cancelled', async () => {
    const { auth } = fakeAuth(null);
    const { deps } = makeDeps(auth, { openAuthSession: async () => null });
    expect(await continueWithGoogle(deps)).toEqual({ status: 'cancelled' });
  });
});

describe('Email link', () => {
  it("sends a guest's new email as a sign-up link that keeps the same user", async () => {
    const { auth } = fakeAuth(GUEST);
    const { deps } = makeDeps(auth);
    expect(await continueWithEmail(deps, '  Sam@Example.com ')).toEqual({ status: 'email_sent', email: 'sam@example.com' });
    expect(auth.updateUser).toHaveBeenCalledWith({ email: 'sam@example.com' }, { emailRedirectTo: 'netai://auth/callback' });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it('sends a sign-in link when the email already has an account, and never makes a new one', async () => {
    const { auth } = fakeAuth(GUEST, { updateUser: async () => ({ data: {}, error: authError('email_exists') }) });
    const { deps } = makeDeps(auth);
    expect(await continueWithEmail(deps, 'sam@example.com')).toEqual({ status: 'email_sent', email: 'sam@example.com' });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'sam@example.com',
      options: { shouldCreateUser: false, emailRedirectTo: 'netai://auth/callback' },
    });
  });

  it('says so when a returning email has no account', async () => {
    const { auth } = fakeAuth(null, { signInWithOtp: async () => ({ data: {}, error: authError('otp_disabled') }) });
    const { deps } = makeDeps(auth);
    expect(await continueWithEmail(deps, 'new@example.com')).toEqual({ status: 'no_account' });
  });

  it('rejects something that is not an email without calling auth', async () => {
    const { auth } = fakeAuth(GUEST);
    const { deps } = makeDeps(auth);
    expect(await continueWithEmail(deps, 'sam@')).toEqual({ status: 'failed' });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it('finishes a sign-up when the link opens the app', async () => {
    const { auth, become } = fakeAuth(GUEST, { exchangeCodeForSession: async () => (become(CONVERTED), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await completeAuthLink(deps, 'netai://auth/callback?code=email-code')).toEqual({ status: 'done', path: 'converted' });
    expect(calls).toEqual(['flushGuest', 'signedUp:email:converted']);
  });

  it('finishes a guest sign-in to an existing account and moves their rows', async () => {
    const { auth, become } = fakeAuth(GUEST, { exchangeCodeForSession: async () => (become(ACCOUNT), { data: {}, error: null }) });
    const { deps, calls } = makeDeps(auth);
    expect(await completeAuthLink(deps, 'netai://auth/callback?code=email-code-2')).toEqual({ status: 'done', path: 'claimed' });
    expect(calls).toEqual(['flushGuest', 'claim:guest-1-refresh', 'adopt:guest-1->user-1', 'signedUp:email:claimed']);
  });

  it('also takes tokens or a token hash, and fails on an error link', async () => {
    const { auth, become } = fakeAuth(null, {
      setSession: async () => (become(ACCOUNT), { data: {}, error: null }),
      verifyOtp: async () => (become(ACCOUNT), { data: {}, error: null }),
    });
    const { deps } = makeDeps(auth);
    expect(await completeAuthLink(deps, 'netai://auth/callback#access_token=a&refresh_token=r&type=magiclink')).toEqual({
      status: 'done',
      path: 'signed_in',
    });
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
    expect(await completeAuthLink(deps, 'netai://auth/callback?token_hash=h&type=magiclink')).toEqual({ status: 'done', path: 'signed_in' });
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'h', type: 'magiclink' });
    expect(await completeAuthLink(deps, 'netai://auth/callback?error=access_denied&error_code=otp_expired')).toEqual({ status: 'failed' });
  });

  it('exchanges each one-time code once, however often it arrives', async () => {
    const { auth, become } = fakeAuth(null, { exchangeCodeForSession: async () => (become(ACCOUNT), { data: {}, error: null }) });
    const { deps } = makeDeps(auth);
    await Promise.all([
      completeAuthLink(deps, 'netai://auth/callback?code=twice'),
      completeAuthLink(deps, 'netai://auth/callback?code=twice', 'google'),
    ]);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });
});

describe('parseAuthRedirect', () => {
  it('reads the query and the part after #, and decodes values', () => {
    expect(parseAuthRedirect('netai://auth/callback?code=abc%20d')).toMatchObject({ code: 'abc d', error: null });
    expect(parseAuthRedirect('netai://auth/callback#access_token=x&refresh_token=y')).toMatchObject({ accessToken: 'x', refreshToken: 'y' });
    expect(parseAuthRedirect('netai://auth/callback?error=server_error#error_code=identity_already_exists')).toMatchObject({
      error: 'server_error',
      errorCode: 'identity_already_exists',
    });
    expect(parseAuthRedirect('netai://auth/callback')).toMatchObject({ code: null, tokenHash: null });
  });
});
