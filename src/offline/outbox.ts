// The outbox: every change the user makes (log, edit portion, delete, and the
// small "already shown" records) is stored on the device first and saved to the
// server in the background, in order, with retries. Nothing the user logged is
// ever lost: a meal stays on the device until the server confirms it, across
// app restarts and offline stretches.
//
// Ops that saved after Home's last snapshot was fetched are kept as
// "confirmed" and layered on top of that snapshot until a newer one includes
// them (see core/homeSnapshot.ts).

import type { LocalOp } from '@core/homeSnapshot.ts';

export type OutboxOp = LocalOp & { opId: string; createdAt: number };

export interface OutboxEntry {
  op: OutboxOp;
  attempts: number;
  nextAttemptAt: number;
  /** null: not failed yet. retryable: will try again. rejected: the server refused it. */
  failure: 'retryable' | 'rejected' | null;
}

interface StoredOutbox {
  pending: OutboxEntry[];
  confirmed: { op: OutboxOp; confirmedAt: number }[];
}

export class OutboxRejectedError extends Error {}

export interface OutboxApi {
  /** Saves one op. Throws OutboxRejectedError when retrying can never succeed. */
  apply(op: OutboxOp): Promise<void>;
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem?(key: string): Promise<void>;
}

/** Show "Still saving" once a save has waited this long. */
export const STILL_SAVING_AFTER_MS = 3000;
export const RETRY_DELAYS_MS = [1000, 2000, 5000, 15_000, 30_000, 60_000, 300_000];

export type MealSaveStatus = 'saved' | 'saving' | 'still_saving' | 'failed';

/** The meal or workout row an op writes (ids are UUIDs, so they never collide). */
function mealIdOf(op: LocalOp): string | null {
  switch (op.kind) {
    case 'meal_insert':
      return op.meal.id;
    case 'meal_update':
    case 'meal_delete':
      return op.mealId;
    case 'workout_insert':
      return op.workout.id;
    case 'workout_delete':
      return op.workoutId;
    default:
      return null;
  }
}

/**
 * Every row an op writes or needs: a meal logged from a built-in flip needs
 * that flip's row first, so it waits while the flip's save is waiting.
 */
function rowIdsOf(op: LocalOp): string[] {
  if (op.kind === 'swap_insert') return [op.swap.id];
  // Stage 17: changes to one cookbook recipe save in order.
  if (op.kind === 'cookbook_put') return [`cookbook:${op.entry.slug}`];
  if (op.kind === 'cookbook_cook') return [`cookbook:${op.cook.slug}`, op.cook.id];
  if (op.kind === 'meal_insert' && op.meal.swapId) return [op.meal.id, op.meal.swapId];
  const id = mealIdOf(op);
  return id ? [id] : [];
}

export interface Outbox {
  enqueue(op: LocalOp): OutboxOp;
  flush(): Promise<void>;
  restore(): Promise<void>;
  /** Confirmed-since-last-snapshot ops, then pending ops, in order. */
  ops(): LocalOp[];
  pending(): readonly OutboxEntry[];
  mealStatus(mealId: string, nowMs?: number): MealSaveStatus;
  /** Tries failed saves again right away (the Retry link). */
  retry(): Promise<void>;
  /** Call when a Home snapshot fetch starts; returns the marker to pass on success. */
  fetchStarted(): number;
  /** A snapshot fetched after `marker` includes every op confirmed before it. */
  fetchSucceeded(marker: number): void;
  subscribe(listener: () => void): () => void;
}

export function createOutbox(deps: {
  api: OutboxApi;
  storage: KeyValueStorage;
  storageKey: string;
  newId: () => string;
  now?: () => number;
  schedule?: (fn: () => void, ms: number) => unknown;
}): Outbox {
  const now = deps.now ?? (() => Date.now());
  const schedule = deps.schedule ?? ((fn, ms) => setTimeout(fn, ms));
  let pending: OutboxEntry[] = [];
  let confirmed: { op: OutboxOp; confirmedAt: number }[] = [];
  let inFlight: string | null = null;
  let flushing: Promise<void> | null = null;
  let timerAt: number | null = null;
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of listeners) listener();
  };

  const persist = async () => {
    const stored: StoredOutbox = { pending, confirmed };
    try {
      await deps.storage.setItem(deps.storageKey, JSON.stringify(stored));
    } catch {
      // Storage failures are retried on the next change.
    }
  };

  const armTimer = () => {
    const waiting = pending.filter((e) => e.failure !== 'rejected').map((e) => e.nextAttemptAt);
    if (waiting.length === 0) return;
    const at = Math.min(...waiting);
    if (timerAt !== null && timerAt <= at) return;
    timerAt = at;
    schedule(() => {
      timerAt = null;
      void outbox.flush();
    }, Math.max(0, at - now()));
  };

  async function flushOnce(): Promise<void> {
    const blockedRows = new Set<string>();
    let index = 0;
    while (index < pending.length) {
      const entry = pending[index];
      const rows = rowIdsOf(entry.op);
      const due = entry.failure !== 'rejected' && entry.nextAttemptAt <= now();
      if (!due || rows.some((id) => blockedRows.has(id))) {
        for (const id of rows) blockedRows.add(id); // later changes to these rows wait for it
        index += 1;
        continue;
      }
      inFlight = entry.op.opId;
      try {
        await deps.api.apply(entry.op);
        pending = pending.filter((e) => e.op.opId !== entry.op.opId);
        confirmed.push({ op: entry.op, confirmedAt: now() });
        // index stays: the next entry moved into this slot
      } catch (error) {
        const rejected = error instanceof OutboxRejectedError;
        entry.attempts += 1;
        entry.failure = rejected ? 'rejected' : 'retryable';
        entry.nextAttemptAt = now() + RETRY_DELAYS_MS[Math.min(entry.attempts - 1, RETRY_DELAYS_MS.length - 1)];
        for (const id of rows) blockedRows.add(id);
        index += 1;
      } finally {
        inFlight = null;
      }
      await persist();
      notify();
    }
    armTimer();
  }

  const outbox: Outbox = {
    enqueue(local) {
      const op: OutboxOp = { ...local, opId: deps.newId(), createdAt: now() } as OutboxOp;
      const idle = (e: OutboxEntry) => e.op.opId !== inFlight;
      if (op.kind === 'meal_delete' || op.kind === 'workout_delete') {
        // A meal or workout that never reached the server just disappears with its edits.
        const rowId = mealIdOf(op);
        const insert = pending.find((e) => (e.op.kind === 'meal_insert' || e.op.kind === 'workout_insert') && mealIdOf(e.op) === rowId);
        if (insert && idle(insert)) {
          pending = pending.filter((e) => mealIdOf(e.op) !== rowId || !idle(e));
          void persist();
          notify();
          return op;
        }
      }
      if (op.kind === 'meal_update') {
        // Only the latest portion matters among edits still waiting.
        pending = pending.filter((e) => !(e.op.kind === 'meal_update' && e.op.mealId === op.mealId && idle(e)));
      }
      pending.push({ op, attempts: 0, nextAttemptAt: now(), failure: null });
      void persist();
      notify();
      void outbox.flush();
      return op;
    },
    flush() {
      if (!flushing) {
        flushing = flushOnce().finally(() => {
          flushing = null;
        });
      }
      return flushing;
    },
    async restore() {
      try {
        const raw = await deps.storage.getItem(deps.storageKey);
        if (raw) {
          const stored = JSON.parse(raw) as StoredOutbox;
          pending = [...(stored.pending ?? []), ...pending];
          confirmed = [...(stored.confirmed ?? []), ...confirmed];
          // A fresh start tries everything again now.
          for (const entry of pending) {
            if (entry.failure === 'retryable') entry.nextAttemptAt = now();
          }
        }
      } catch {
        // A corrupt store is ignored; never throw at startup.
      }
      notify();
    },
    ops() {
      return [...confirmed.map((c) => c.op), ...pending.map((e) => e.op)];
    },
    pending: () => pending,
    mealStatus(mealId, nowMs = now()) {
      const entries = pending.filter((e) => mealIdOf(e.op) === mealId && e.op.kind !== 'meal_delete' && e.op.kind !== 'workout_delete');
      if (entries.length === 0) return 'saved';
      if (entries.some((e) => e.failure !== null)) return 'failed';
      const oldest = Math.min(...entries.map((e) => e.op.createdAt));
      return nowMs - oldest >= STILL_SAVING_AFTER_MS ? 'still_saving' : 'saving';
    },
    async retry() {
      for (const entry of pending) {
        entry.nextAttemptAt = now();
        if (entry.failure === 'rejected') entry.failure = 'retryable';
      }
      await persist();
      notify();
      await outbox.flush();
    },
    fetchStarted() {
      return now();
    },
    fetchSucceeded(marker) {
      const before = confirmed.length;
      confirmed = confirmed.filter((c) => c.confirmedAt >= marker);
      if (confirmed.length !== before) {
        void persist();
        notify();
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return outbox;
}
