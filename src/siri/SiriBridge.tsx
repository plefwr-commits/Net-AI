// Stage 52: where requests from Siri, the Apple Watch and the app icon's quick
// actions come in. It waits until the app has started and gone to its first
// screen (so opening a screen never fights the start), makes sure Home's data
// is in, then carries out each request in order (intents.ts) and opens the
// screen it names. Requests that can't run yet stay queued and are tried again
// when the app comes back or the data arrives.

import { randomUUID } from 'expo-crypto';
import { useAppIntents, getPendingInvocationsAsync, removePendingInvocationAsync, isAvailable } from 'expo-app-intents';
import * as QuickActions from 'expo-quick-actions';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';

import { appOpenStore } from '@/boot/appOpen.ts';
import { bootStore } from '@/boot/boot.ts';
import { homeDataStore, loadCachedHome, refreshHome } from '@/home/homeData.ts';
import { useStore } from '@/state/store.ts';

import { loadHandled } from './handled.ts';
import { handleInvocation, type Invocation } from './intents.ts';

/** One request at a time, whichever way it came in. */
let chain: Promise<unknown> = Promise.resolve();

function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = chain.then(work, work);
  chain = next.catch(() => {});
  return next;
}

async function prepare(): Promise<void> {
  await loadHandled();
  if (!homeDataStore.get().server) await loadCachedHome();
  if (!homeDataStore.get().server) await refreshHome().catch(() => {});
}

/** Carries out one request; true when it is finished with (done or let go). */
async function runOne(inv: Invocation, queued: boolean): Promise<boolean> {
  const outcome = await handleInvocation(inv);
  if (outcome.kind === 'keep') return false;
  if (queued) await removePendingInvocationAsync(inv.id).catch(() => {});
  if (outcome.kind === 'done' && outcome.go) router.navigate(outcome.go);
  return true;
}

function runQueued(pending: readonly Invocation[]): Promise<void> {
  return serial(async () => {
    if (pending.length === 0) return;
    await prepare();
    for (const inv of pending) {
      try {
        await runOne(inv, true);
      } catch {
        // Left queued for the next try.
      }
    }
  });
}

/** A quick action from the app icon, carried out like a request from Siri. */
export function quickActionInvocation(action: QuickActions.Action, nowMs: number = Date.now()): Invocation | null {
  const params = action.params ?? {};
  const name = typeof params.usual === 'string' ? 'logUsual' : params.water === true ? 'addWater' : typeof params.to === 'string' ? 'open' : null;
  if (!name) return null;
  return { id: randomUUID(), name, params: { ...params, from: 'icon' }, createdAt: nowMs };
}

function runQuick(action: QuickActions.Action): Promise<void> {
  return serial(async () => {
    const inv = quickActionInvocation(action);
    if (!inv) return;
    await prepare();
    await runOne(inv, false).catch(() => false);
  });
}

/** The cold-start quick action is read once, however often the bridge mounts. */
let initialTaken = false;

function Consumer() {
  useAppIntents((pending) => runQueued(pending));

  useEffect(() => {
    // Tried again when the app comes back and when Home's data arrives.
    const retry = () => {
      if (!isAvailable()) return;
      void getPendingInvocationsAsync()
        .then((pending) => runQueued(pending))
        .catch(() => {});
    };
    const stops = [appOpenStore.subscribe(retry), homeDataStore.subscribe(retry)];
    const quick = QuickActions.addListener((action) => void runQuick(action));
    if (!initialTaken) {
      initialTaken = true;
      const first = QuickActions.initial;
      if (first) void runQuick(first);
    }
    return () => {
      for (const stop of stops) stop();
      quick.remove();
    };
  }, []);
  return null;
}

/** Mounted once in the root layout. */
export function SiriBridge() {
  const boot = useStore(bootStore);
  const pathname = usePathname();
  // Once the start screen has sent the app on its way, stay mounted.
  const [started, setStarted] = useState(false);
  const ready = boot.ready && boot.hasProfile && pathname !== '/';
  if (ready && !started) setStarted(true);
  return started || ready ? <Consumer /> : null;
}
