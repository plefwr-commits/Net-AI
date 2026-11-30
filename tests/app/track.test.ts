import {
  ANALYTICS_QUEUE_KEY,
  createTracker,
  FLUSH_AT_EVENTS,
  type QueuedEvent,
} from '@/analytics/track.ts';

class MemoryStorage {
  data = new Map<string, string>();
  async getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

function harness(userId: string | null = 'user-1') {
  const sent: Array<{ batch: QueuedEvent[]; userId: string | null }> = [];
  let failing = false;
  let currentUser = userId;
  const storage = new MemoryStorage();
  const tracker = createTracker({
    sink: {
      async send(batch, uid) {
        if (failing) throw new Error('offline');
        sent.push({ batch, userId: uid });
      },
    },
    storage,
    currentUserId: () => currentUser,
    now: () => new Date('2026-11-30T15:00:00Z'),
    schedule: () => undefined,
  });
  return {
    tracker,
    sent,
    storage,
    setFailing: (v: boolean) => (failing = v),
    setUser: (u: string | null) => (currentUser = u),
  };
}

describe('track()', () => {
  it('batches events and writes them in one request', async () => {
    const { tracker, sent } = harness();
    for (let i = 0; i < FLUSH_AT_EVENTS - 1; i++) tracker.track('meal_logged', { source: 'search' });
    expect(sent).toHaveLength(0);
    tracker.track('meal_logged', { source: 'photo' });
    await tracker.flush();
    expect(sent).toHaveLength(1);
    expect(sent[0].batch).toHaveLength(FLUSH_AT_EVENTS);
    expect(sent[0].userId).toBe('user-1');
  });

  it('keeps events through a failed write and an app restart', async () => {
    const { tracker, storage, setFailing } = harness();
    setFailing(true);
    tracker.track('swap_made');
    await tracker.flush();
    expect(tracker.pending()).toHaveLength(1);
    expect(JSON.parse(storage.data.get(ANALYTICS_QUEUE_KEY)!)).toHaveLength(1);

    // A new run of the app picks the queue up from storage.
    const sent: QueuedEvent[][] = [];
    const restarted = createTracker({
      sink: { send: async (batch) => void sent.push(batch) },
      storage,
      currentUserId: () => 'user-1',
      schedule: () => undefined,
    });
    await restarted.restore();
    await restarted.flush();
    expect(sent.flat().map((e) => e.event)).toEqual(['swap_made']);
  });

  it('writes setup_blocked_age with no user and no props, immediately', async () => {
    const { tracker, sent } = harness(null);
    tracker.track('setup_blocked_age', { age: 16 } as never);
    await tracker.flush();
    expect(sent).toEqual([
      { batch: [{ event: 'setup_blocked_age', props: {}, occurredAt: '2026-11-30T15:00:00.000Z', userId: null }], userId: null },
    ]);
  });

  it('records nothing else before a user exists', async () => {
    const { tracker } = harness(null);
    tracker.track('meal_logged', { source: 'photo' });
    expect(tracker.pending()).toHaveLength(0);
  });

  it("never writes one user's events as another's", async () => {
    const { tracker, sent, setUser } = harness('user-1');
    tracker.track('swap_opened');
    setUser('user-2');
    tracker.track('swap_opened');
    await tracker.flush();
    expect(sent).toEqual([{ batch: [expect.objectContaining({ userId: 'user-2' })], userId: 'user-2' }]);
    expect(tracker.pending()).toHaveLength(0);
  });
});
