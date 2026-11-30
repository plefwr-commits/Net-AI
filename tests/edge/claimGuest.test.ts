import { type ClaimDeps, handleClaimGuest } from '../../supabase/functions/claim-guest/handler.ts';

function setup(over: Partial<ClaimDeps> = {}) {
  const claims: [string, string][] = [];
  const deleted: string[] = [];
  const deps: ClaimDeps = {
    authenticate: async (req) => {
      const auth = req.headers.get('Authorization');
      if (auth === 'Bearer account') return { userId: 'user-1', isGuest: false };
      if (auth === 'Bearer guest') return { userId: 'guest-1', isGuest: true };
      return null;
    },
    guestFromRefreshToken: async (token) => {
      if (token === 'guest-refresh') return { userId: 'guest-1', isAnonymous: true, refreshToken: 'guest-refresh-2' };
      if (token === 'account-refresh') return { userId: 'user-2', isAnonymous: false, refreshToken: 'x' };
      if (token === 'own-refresh') return { userId: 'user-1', isAnonymous: true, refreshToken: 'x' };
      if (token === 'auth-down') throw new Error('timeout');
      return null;
    },
    claim: async (guest, user) => {
      claims.push([guest, user]);
    },
    deleteUser: async (id) => {
      deleted.push(id);
    },
    ...over,
  };
  return { deps, claims, deleted };
}

const post = (token: string | null, body: unknown) =>
  new Request('https://x/functions/v1/claim-guest', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });

describe('claim-guest', () => {
  it("moves the guest's rows to the signed-in account, then deletes the guest", async () => {
    const { deps, claims, deleted } = setup();
    const res = await handleClaimGuest(post('account', { guest_refresh_token: 'guest-refresh' }), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'claimed' });
    expect(claims).toEqual([['guest-1', 'user-1']]);
    expect(deleted).toEqual(['guest-1']);
  });

  it('only moves rows into a real account, and only from a guest', async () => {
    const { deps, claims } = setup();
    expect((await handleClaimGuest(post('guest', { guest_refresh_token: 'guest-refresh' }), deps)).status).toBe(403);
    expect((await handleClaimGuest(post('account', { guest_refresh_token: 'account-refresh' }), deps)).status).toBe(403);
    expect((await handleClaimGuest(post('account', { guest_refresh_token: 'own-refresh' }), deps)).status).toBe(403);
    expect(claims).toEqual([]);
  });

  it('needs a signed-in caller and a valid guest token', async () => {
    const { deps, claims } = setup();
    expect((await handleClaimGuest(post(null, { guest_refresh_token: 'guest-refresh' }), deps)).status).toBe(401);
    expect((await handleClaimGuest(post('account', {}), deps)).status).toBe(400);
    expect((await handleClaimGuest(post('account', { guest_refresh_token: 'expired' }), deps)).status).toBe(404);
    expect((await handleClaimGuest(post('account', { guest_refresh_token: 'auth-down' }), deps)).status).toBe(503);
    expect(claims).toEqual([]);
  });

  it('keeps the guest when the move fails, and hands back the new token to try again with', async () => {
    const { deps, deleted } = setup({
      claim: async () => {
        throw new Error('db down');
      },
    });
    const res = await handleClaimGuest(post('account', { guest_refresh_token: 'guest-refresh' }), deps);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'claim_failed', retry_token: 'guest-refresh-2' });
    expect(deleted).toEqual([]);
  });
});
