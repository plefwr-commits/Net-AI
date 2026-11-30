// Moving a guest's rows to the account they signed in to (claim-guest). If the
// move can't finish now, the guest's token is kept and the move is tried again
// on the next app open.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getSupabase } from '@/lib/supabase.ts';

const PENDING_CLAIM_KEY = 'net-ai/pending-claim/v1';

/** True when the guest's rows are now the account's. */
export async function claimGuest(guestRefreshToken: string): Promise<boolean> {
  try {
    const { data, error } = await getSupabase().functions.invoke('claim-guest', { body: { guest_refresh_token: guestRefreshToken } });
    if (!error && data?.status === 'claimed') {
      await AsyncStorage.removeItem(PENDING_CLAIM_KEY);
      return true;
    }
    // A failed move hands back the guest's next token (checking used the old one up).
    let retry = guestRefreshToken;
    const response = (error as { context?: Response } | null)?.context;
    if (response && typeof response.json === 'function') {
      const body = (await response.json().catch(() => null)) as { error?: string; retry_token?: string } | null;
      if (body?.error === 'guest_not_found' || body?.error === 'not_a_guest') {
        await AsyncStorage.removeItem(PENDING_CLAIM_KEY);
        return false;
      }
      if (typeof body?.retry_token === 'string') retry = body.retry_token;
    }
    await AsyncStorage.setItem(PENDING_CLAIM_KEY, retry);
  } catch {
    await AsyncStorage.setItem(PENDING_CLAIM_KEY, guestRefreshToken).catch(() => {});
  }
  return false;
}

/** On app open: finish a guest-to-account move that couldn't finish before. */
export async function retryPendingClaim(): Promise<boolean> {
  const token = await AsyncStorage.getItem(PENDING_CLAIM_KEY).catch(() => null);
  if (!token) return false;
  const { data } = await getSupabase().auth.getSession();
  if (!data.session || data.session.user.is_anonymous === true) return false;
  return claimGuest(token);
}
