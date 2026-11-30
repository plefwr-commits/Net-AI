// Delete account: removes the caller's auth user. Every row of theirs goes
// with it, because each table references auth.users with ON DELETE CASCADE.
// Leaves one anonymous account_deleted event (no user id, no props). Only ever
// deletes the caller: the user comes from the token, never from the body.

import type { Caller } from '../_shared/caller.ts';
import { json, preflight } from '../_shared/http.ts';

export interface DeleteAccountDeps {
  authenticate(req: Request): Promise<Caller | null>;
  deleteUser(userId: string): Promise<void>;
  recordDeleted(): Promise<void>;
}

export async function handleDeleteAccount(req: Request, deps: DeleteAccountDeps): Promise<Response> {
  const early = preflight(req);
  if (early) return early;
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const caller = await deps.authenticate(req);
  if (!caller) return json({ error: 'unauthorized' }, 401);

  try {
    await deps.deleteUser(caller.userId);
  } catch {
    return json({ error: 'delete_failed' }, 500);
  }
  try {
    await deps.recordDeleted();
  } catch {
    // The account is gone either way; the event is best effort.
  }
  return json({ status: 'deleted' });
}
