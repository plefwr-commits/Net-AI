// Stage 52: requests from Siri and the Apple Watch this phone already carried
// out. The system can hand the same request over more than once (and the watch
// sends twice when the phone is out of reach), so each one is written down
// here, on the phone, before it is let go. The watch's own ids go back to it
// in today's summary, so it stops showing its quick fill once the real number
// is in.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearPendingInvocationsAsync } from 'expo-app-intents';

import { createStore } from '@/state/store.ts';

const KEY = 'net-ai/siri/v1/handled';
/** Enough to cover a day of watch taps and a few retries. */
const KEEP = 120;

export interface HandledEntry {
  /** The system's request id. */
  id: string;
  /** The watch's id for the tap, when it came from the watch. */
  wid?: string;
  at: number;
}

export const handledStore = createStore<{ loaded: boolean; entries: HandledEntry[] }>({ loaded: false, entries: [] });

function parse(raw: string | null): HandledEntry[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (e): e is HandledEntry =>
        typeof e === 'object' && e !== null && typeof (e as HandledEntry).id === 'string' && typeof (e as HandledEntry).at === 'number',
    );
  } catch {
    return [];
  }
}

let loading: Promise<HandledEntry[]> | null = null;

export function loadHandled(): Promise<HandledEntry[]> {
  if (handledStore.get().loaded) return Promise.resolve(handledStore.get().entries);
  if (!loading) {
    loading = AsyncStorage.getItem(KEY)
      .catch(() => null)
      .then((raw) => {
        const entries = parse(raw);
        handledStore.set({ loaded: true, entries });
        loading = null;
        return entries;
      });
  }
  return loading;
}

/** Whether this request (or the same watch tap sent again) was already carried out. */
export async function wasHandled(id: string, wid?: string): Promise<boolean> {
  const entries = await loadHandled();
  return entries.some((e) => e.id === id || (wid !== undefined && e.wid === wid));
}

export async function markHandled(id: string, wid?: string, nowMs: number = Date.now()): Promise<void> {
  const entries = await loadHandled();
  if (entries.some((e) => e.id === id)) return;
  const next = [...entries, { id, ...(wid ? { wid } : {}), at: nowMs }].slice(-KEEP);
  handledStore.set({ loaded: true, entries: next });
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

/** The watch taps already in today's numbers, oldest first. */
export function appliedWatchIds(): string[] {
  return handledStore
    .get()
    .entries.map((e) => e.wid)
    .filter((wid): wid is string => typeof wid === 'string');
}

/**
 * Sign out: requests still waiting were made for the person leaving, so they
 * are let go. Delete account: the list of handled ones goes too.
 */
export async function clearSiriRequests(options: { erase: boolean }): Promise<void> {
  await clearPendingInvocationsAsync().catch(() => {});
  if (!options.erase) return;
  handledStore.set({ loaded: true, entries: [] });
  await AsyncStorage.removeItem(KEY).catch(() => {});
}

export function resetHandledForTests(): void {
  handledStore.set({ loaded: false, entries: [] });
  loading = null;
}
