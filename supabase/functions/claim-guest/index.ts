// Edge Function entry: POST { guest_refresh_token } with the account's token.

import { handleClaimGuest } from './handler.ts';
import { accountAdmin, authenticate, guestFromRefreshToken, claimGuestRows } from '../_shared/server.ts';

Deno.serve((req) =>
  handleClaimGuest(req, {
    authenticate,
    guestFromRefreshToken,
    claim: claimGuestRows,
    deleteUser: accountAdmin().deleteUser,
  }),
);
