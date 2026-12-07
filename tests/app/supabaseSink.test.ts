import type { SupabaseClient } from '@supabase/supabase-js';

import { supabaseSink } from '@/analytics/supabaseSink.ts';
import type { QueuedEvent } from '@/analytics/track.ts';

/** A fake events table that only takes some names, like the real check constraint. */
function fakeTable(allowed: string[], offline = false) {
  const stored: string[] = [];
  const inserts: number[] = [];
  const client = {
    from: () => ({
      insert: async (rows: { event: string } | { event: string }[]) => {
        const list = Array.isArray(rows) ? rows : [rows];
        inserts.push(list.length);
        if (offline) return { error: { code: '', message: 'Failed to fetch' } };
        if (list.some((r) => !allowed.includes(r.event))) return { error: { code: '23514', message: 'violates check constraint "events_event_check"' } };
        stored.push(...list.map((r) => r.event));
        return { error: null };
      },
    }),
  } as unknown as SupabaseClient;
  return { client, stored, inserts };
}

const ev = (event: string): QueuedEvent => ({ event: event as QueuedEvent['event'], props: {}, occurredAt: '2026-12-07T18:00:00.000Z', userId: 'u1' });

describe('the events sink', () => {
  it('sends a batch in one insert', async () => {
    const t = fakeTable(['coach_opened', 'coach_asked']);
    await supabaseSink(() => t.client).send([ev('coach_opened'), ev('coach_asked')], 'u1');
    expect(t.inserts).toEqual([2]);
    expect(t.stored).toEqual(['coach_opened', 'coach_asked']);
  });

  it('keeps the rest of a batch when the table refuses a name it does not know yet', async () => {
    const t = fakeTable(['coach_opened', 'coach_asked']);
    await expect(supabaseSink(() => t.client).send([ev('coach_opened'), ev('coach_move_used'), ev('coach_asked')], 'u1')).resolves.toBeUndefined();
    expect(t.stored).toEqual(['coach_opened', 'coach_asked']);
  });

  it('still fails (so the batch is retried) when the table can not be reached', async () => {
    const t = fakeTable(['coach_opened'], true);
    await expect(supabaseSink(() => t.client).send([ev('coach_opened')], 'u1')).rejects.toThrow('Failed to fetch');
  });
});
