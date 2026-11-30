// The phone's time zone, read again whenever the app comes back to the
// foreground (a flight changes it while the app sleeps).

import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { deviceTimeZone } from '@/lib/time.ts';

function subscribe(listener: () => void): () => void {
  const sub = AppState.addEventListener('change', listener);
  return () => sub.remove();
}

export function useTimeZone(): string {
  return useSyncExternalStore(subscribe, deviceTimeZone, deviceTimeZone);
}
