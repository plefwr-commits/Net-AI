// The Setup answers while they are being entered. Nothing here is saved until
// the age check passes on step 2.

import { createStore, useStore } from '@/state/store.ts';

import { emptyDraft, type SetupDraft } from './setupFlow.ts';

export const setupDraftStore = createStore<SetupDraft>(emptyDraft);

export function useSetupDraft(): SetupDraft {
  return useStore(setupDraftStore);
}

export function updateDraft(patch: Partial<SetupDraft>): void {
  setupDraftStore.set((prev) => ({ ...prev, ...patch }));
}

export function resetDraft(): void {
  setupDraftStore.set(emptyDraft);
}
