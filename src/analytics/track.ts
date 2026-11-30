// track(event, props) is the only way the app records analytics. Events are
// queued, persisted on the device so a closed app doesn't lose them, and
// written in batches. The sink is swappable (Supabase events table today,
// PostHog later) without touching any caller.

import type { AnalyticsEvent } from '@core/events.ts';

export type EventProps = Record<string, string | number | boolean | null>;

export interface QueuedEvent {
  event: AnalyticsEvent;
  props: EventProps;
  occurredAt: string;
  /** The signed-in (or guest) user when the event happened; null before any user exists. */
  userId: string | null;
}

export interface AnalyticsSink {
  /** Writes one batch for one user (or for no user). Throws on failure. */
  send(batch: QueuedEvent[], userId: string | null): Promise<void>;
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const ANALYTICS_QUEUE_KEY = 'net-ai/analytics-queue/v1';
export const FLUSH_AT_EVENTS = 10;
export const FLUSH_EVERY_MS = 15_000;
const MAX_QUEUE = 500;

/** Events that may be written with no user, and then only with no props. */
const ANONYMOUS_EVENTS: ReadonlySet<AnalyticsEvent> = new Set(['setup_blocked_age']);

export interface Tracker {
  track(event: AnalyticsEvent, props?: EventProps): void;
  flush(): Promise<void>;
  /** Loads events a previous run left unsent. */
  restore(): Promise<void>;
  pending(): readonly QueuedEvent[];
}

export function createTracker(deps: {
  sink: AnalyticsSink;
  storage: KeyValueStorage;
  currentUserId: () => string | null;
  now?: () => Date;
  schedule?: (fn: () => void, ms: number) => unknown;
}): Tracker {
  const now = deps.now ?? (() => new Date());
  const schedule = deps.schedule ?? ((fn, ms) => setTimeout(fn, ms));
  let queue: QueuedEvent[] = [];
  let flushing: Promise<void> | null = null;
  let timerSet = false;

  const persist = () => deps.storage.setItem(ANALYTICS_QUEUE_KEY, JSON.stringify(queue)).catch(() => {});

  const armTimer = () => {
    if (timerSet) return;
    timerSet = true;
    schedule(() => {
      timerSet = false;
      void tracker.flush();
    }, FLUSH_EVERY_MS);
  };

  async function flushOnce(): Promise<void> {
    if (queue.length === 0) return;
    const userId = deps.currentUserId();
    const batch = queue.filter((e) => e.userId === userId);
    // Events for a user who is no longer signed in on this device can't be
    // written by this session; they are dropped rather than misattributed.
    const stranded = queue.filter((e) => e.userId !== userId && e.userId !== null);
    const anonymousWaiting = queue.filter((e) => e.userId === null && userId !== null);
    if (batch.length > 0) {
      try {
        await deps.sink.send(batch, userId);
      } catch {
        armTimer();
        return;
      }
    }
    const sent = new Set([...batch, ...stranded]);
    queue = queue.filter((e) => !sent.has(e));
    // Anonymous events can only be written with no session; once a session
    // exists they can never be sent, so drop them.
    if (anonymousWaiting.length > 0) queue = queue.filter((e) => !anonymousWaiting.includes(e));
    await persist();
  }

  const tracker: Tracker = {
    track(event, props = {}) {
      const anonymous = ANONYMOUS_EVENTS.has(event);
      const userId = anonymous ? null : deps.currentUserId();
      if (!anonymous && userId === null) return; // nothing is recorded before a user exists
      queue.push({ event, props: anonymous ? {} : props, occurredAt: now().toISOString(), userId });
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
      void persist();
      if (queue.length >= FLUSH_AT_EVENTS || anonymous) void tracker.flush();
      else armTimer();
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
        const saved = await deps.storage.getItem(ANALYTICS_QUEUE_KEY);
        const parsed = saved ? (JSON.parse(saved) as QueuedEvent[]) : [];
        if (Array.isArray(parsed)) queue = [...parsed, ...queue].slice(-MAX_QUEUE);
      } catch {
        // A corrupt queue is dropped; analytics never blocks the app.
      }
    },
    pending: () => queue,
  };
  return tracker;
}
