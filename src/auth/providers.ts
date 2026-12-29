// The sign-ins the server has switched on, from its public settings. A button
// for one that is off would only lead to an error page, so the screen asks
// first, and one switched on later shows up on its own.

import { config } from '@/config.ts';
import { fetchWithLimit } from '@/lib/fetchWithLimit.ts';

export interface SignInWays {
  apple: boolean;
  google: boolean;
}

const NONE: SignInWays = { apple: false, google: false };
let known: SignInWays | null = null;

/** Not reachable counts as off: neither would work right now, and the email box is there. */
export async function signInWays(): Promise<SignInWays> {
  if (known) return known;
  try {
    const answer = await fetchWithLimit(`${config.supabaseUrl}/auth/v1/settings`, { headers: { apikey: config.supabaseAnonKey } });
    if (!answer.ok) return NONE;
    const { external } = (await answer.json()) as { external?: Partial<Record<keyof SignInWays, unknown>> };
    known = { apple: external?.apple === true, google: external?.google === true };
    return known;
  } catch {
    return NONE;
  }
}

export function forgetSignInWaysForTests(): void {
  known = null;
}
