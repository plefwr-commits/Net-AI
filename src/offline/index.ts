// The current user's outbox. Each user on the phone has their own, so a
// different account never sends someone else's meals.

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { currentUserId } from '@/auth/session.ts';
import { getSupabase } from '@/lib/supabase.ts';

import { createOutbox, type Outbox } from './outbox.ts';
import { supabaseOutboxApi } from './supabaseOutboxApi.ts';

export const OUTBOX_KEY = 'net-ai/outbox/v1';

let current: { userId: string; outbox: Outbox; ready: Promise<void> } | null = null;
let hooked = false;
let version = 0;
const versionListeners = new Set<() => void>();

function bump() {
  version += 1;
  for (const listener of versionListeners) listener();
}

/** The signed-in (or guest) user's outbox, restored from the device. */
export function getOutbox(): Outbox | null {
  const userId = currentUserId();
  if (!userId) return null;
  if (current?.userId === userId) return current.outbox;
  const outbox = createOutbox({
    api: supabaseOutboxApi(getSupabase, currentUserId),
    storage: AsyncStorage,
    storageKey: `${OUTBOX_KEY}/${userId}`,
    newId: randomUUID,
  });
  outbox.subscribe(bump);
  const ready = outbox.restore().then(() => outbox.flush());
  current = { userId, outbox, ready };
  hookConnectivity();
  bump();
  return outbox;
}

/** Resolves once the stored outbox has been loaded. */
export function outboxReady(): Promise<void> {
  getOutbox();
  return current?.ready ?? Promise.resolve();
}

function hookConnectivity() {
  if (hooked) return;
  hooked = true;
  NetInfo.addEventListener((state) => {
    if (state.isConnected) void current?.outbox.flush();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void current?.outbox.flush();
  });
}

/** Re-renders when anything in the outbox changes. */
export function useOutboxVersion(): number {
  return useSyncExternalStore(
    (listener) => {
      versionListeners.add(listener);
      return () => versionListeners.delete(listener);
    },
    () => version,
    () => version,
  );
}

/** For tests. */
export function setOutboxForTests(userId: string | null, outbox: Outbox | null): void {
  current = userId && outbox ? { userId, outbox, ready: Promise.resolve() } : null;
  if (outbox) outbox.subscribe(bump);
  bump();
}
