// The Setup answers while they are being entered. Nothing here is saved to the
// phone or the server until the age check passes on step 2 (a browser tab
// remembers them through a reload: draftStash.ts).

import { createStore, useStore } from '@/state/store.ts';

import { forgetStash, readStash, stashDraft } from './draftStash.ts';
import { emptyDraft, type SetupDraft } from './setupFlow.ts';

export const setupDraftStore = createStore<SetupDraft>(readStash() ?? emptyDraft);
setupDraftStore.subscribe(() => stashDraft(setupDraftStore.get()));

export function useSetupDraft(): SetupDraft {
  return useStore(setupDraftStore);
}

export function updateDraft(patch: Partial<SetupDraft>): void {
  setupDraftStore.set((prev) => ({ ...prev, ...patch }));
}

export function resetDraft(): void {
  setupDraftStore.set(emptyDraft);
  forgetStash();
}
