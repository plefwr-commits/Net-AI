// A guest signed in to an account that already existed: move the guest's rows
// to it (public.claim_guest), then delete the guest user. The caller is the
// account (from its token). The guest proves it is theirs with the guest
// session's refresh token, which still works after an email link opened hours
// later. Checking it uses it up, so a failed move hands back the new one
// (retry_token) for the next try.

import type { Caller } from '../_shared/caller.ts';
import { json, preflight, readJson } from '../_shared/http.ts';

export interface GuestIdentity {
  userId: string;
  isAnonymous: boolean;
  /** The guest's next refresh token (checking the old one used it up). */
  refreshToken: string;
}

export interface ClaimDeps {
  authenticate(req: Request): Promise<Caller | null>;
  /** Who a refresh token belongs to; null if it isn't valid. Throws if auth can't be reached. */
  guestFromRefreshToken(token: string): Promise<GuestIdentity | null>;
  claim(guestId: string, userId: string): Promise<void>;
  deleteUser(userId: string): Promise<void>;
}

export async function handleClaimGuest(req: Request, deps: ClaimDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);
  if (caller.isGuest) return json({ error: 'not_an_account' }, 403);

  const body = await readJson(req);
  const token = typeof body.guest_refresh_token === 'string' ? body.guest_refresh_token.trim() : '';
  if (token.length === 0 || token.length > 512) return json({ error: 'bad_request' }, 400);

  let guest: GuestIdentity | null;
  try {
    guest = await deps.guestFromRefreshToken(token);
  } catch {
    return json({ error: 'try_later' }, 503);
  }
  if (!guest) return json({ error: 'guest_not_found' }, 404);
  // Only a guest's rows can move, and never an account's into itself.
  if (!guest.isAnonymous || guest.userId === caller.userId) return json({ error: 'not_a_guest' }, 403);

  try {
    await deps.claim(guest.userId, caller.userId);
  } catch {
    return json({ error: 'claim_failed', retry_token: guest.refreshToken }, 500);
  }
  try {
    await deps.deleteUser(guest.userId);
  } catch {
    // The rows have moved; an empty guest left behind is harmless.
  }
  return json({ status: 'claimed' });
}
