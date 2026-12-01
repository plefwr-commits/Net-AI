// The quick-log menu behind the tab bar's "+": open or closed.

import { createStore, useStore } from '@/state/store.ts';

export const quickAddStore = createStore(false);

export function useQuickAddOpen(): boolean {
  return useStore(quickAddStore);
}
