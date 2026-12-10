// Edge Function entry: POST with the user's token, no body.

import { handleDeleteAccount } from './handler.ts';
import { accountAdmin, authenticate } from '../_shared/server.ts';

const admin = accountAdmin();

Deno.serve((req) =>
  handleDeleteAccount(req, {
    authenticate,
    deleteUser: admin.deleteUser,
    recordDeleted: admin.recordDeleted,
    forgetStoreCustomer: admin.forgetStoreCustomer,
  }),
);
