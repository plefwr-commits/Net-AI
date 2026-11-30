// Where a sign-in stands. Kept outside the screens: on Android a Google return
// can open the callback route mid-flow, and the email link always does, so
// both the sign-in screen and that route read the same state.

import { createStore } from '@/state/store.ts';

import type { SignInMethod, SignInOutcome } from './signIn.ts';

export type AuthFlowState =
  | { status: 'idle' }
  | { status: 'working'; method: SignInMethod }
  | Exclude<SignInOutcome, { status: 'cancelled' }>;

export const authFlowStore = createStore<AuthFlowState>({ status: 'idle' });

/** Runs one sign-in at a time; a second tap while one runs does nothing. */
export async function runAuth(method: SignInMethod, task: () => Promise<SignInOutcome>): Promise<SignInOutcome | null> {
  if (authFlowStore.get().status === 'working') return null;
  authFlowStore.set({ status: 'working', method });
  let outcome: SignInOutcome;
  try {
    outcome = await task();
  } catch {
    outcome = { status: 'failed' };
  }
  authFlowStore.set(outcome.status === 'cancelled' ? { status: 'idle' } : outcome);
  return outcome;
}

export function resetAuthFlow(): void {
  authFlowStore.set({ status: 'idle' });
}
