// The current user's outbox. Each user on the phone has their own, so a
// different account never sends someone else's meals.

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import type { LocalOp } from '@core/homeSnapshot.ts';

import { currentUserId } from '@/auth/session.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { keepMealExtras } from '@/meals/mealExtras.ts';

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
    api: supabaseOutboxApi(getSupabase, currentUserId, keepMealExtras),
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
  // Only isConnected is used. On the web, NetInfo's extra reachability check pings
  // the site's root, which isn't the app on a subpath (the GitHub Pages preview).
  if (Platform.OS === 'web') NetInfo.configure({ reachabilityShouldRun: () => false });
  NetInfo.addEventListener((state) => {
    if (state.isConnected) void current?.outbox.flush();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void current?.outbox.flush();
  });
}

/** Calls back whenever the outbox changes (a log, an edit or a delete waiting to send, or one that sent). */
export function onOutboxChange(listener: () => void): () => void {
  return subscribeVersion(listener);
}

function subscribeVersion(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

let opsCache: { version: number; ops: readonly LocalOp[] } = { version: -1, ops: [] };

function opsSnapshot(): readonly LocalOp[] {
  if (opsCache.version !== version) opsCache = { version, ops: current?.outbox.ops() ?? [] };
  return opsCache.ops;
}

/** The outbox's unconfirmed changes. A new array only when the outbox changes, so it re-renders exactly then. */
export function useOutboxOps(): readonly LocalOp[] {
  return useSyncExternalStore(subscribeVersion, opsSnapshot, opsSnapshot);
}

/**
 * Lets go of a user's outbox when they sign out or delete their account. On
 * sign out the stored changes stay on the phone and send at their next sign-in;
 * after a delete they are erased (the server copy is already gone).
 */
export async function forgetOutbox(userId: string, options: { erase: boolean }): Promise<void> {
  if (current?.userId === userId) {
    current = null;
    bump();
  }
  if (options.erase) {
    try {
      await AsyncStorage.removeItem(`${OUTBOX_KEY}/${userId}`);
    } catch {
      // ignore
    }
  }
}

/**
 * Takes the changes a user's stored outbox still holds, removing them from the
 * phone. A guest who signs in to an existing account hands these over.
 */
export async function takeStoredOps(userId: string): Promise<LocalOp[]> {
  const key = `${OUTBOX_KEY}/${userId}`;
  try {
    const raw = await AsyncStorage.getItem(key);
    await AsyncStorage.removeItem(key);
    if (!raw) return [];
    const stored = JSON.parse(raw) as { pending?: { op: LocalOp & { opId?: string; createdAt?: number } }[] };
    return (stored.pending ?? []).map(({ op }) => {
      const { opId: _opId, createdAt: _createdAt, ...local } = op;
      return local as LocalOp;
    });
  } catch {
    return [];
  }
}

/** For tests. */
export function setOutboxForTests(userId: string | null, outbox: Outbox | null): void {
  current = userId && outbox ? { userId, outbox, ready: Promise.resolve() } : null;
  if (outbox) outbox.subscribe(bump);
  bump();
}
