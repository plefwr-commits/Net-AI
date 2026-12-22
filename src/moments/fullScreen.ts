// While a moment is up it has the whole screen: the tab bar steps out of the
// way, and comes back when the moment closes. (Moments are drawn by Home, which
// lives above the bar, so without this the bar would show under them.)

import { useEffect } from 'react';

import { createStore, useStore } from '@/state/store.ts';

const showing = createStore(0);

export function useFullScreenMoment(): void {
  useEffect(() => {
    showing.set((n) => n + 1);
    return () => showing.set((n) => n - 1);
  }, []);
}

export function useMomentShowing(): boolean {
  return useStore(showing) > 0;
}
