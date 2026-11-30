// Analytics sink for the Supabase events table. Swapping to PostHog later means
// writing another AnalyticsSink; track() callers don't change.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { AnalyticsSink } from './track.ts';

export function supabaseSink(client: () => SupabaseClient): AnalyticsSink {
  return {
    async send(batch, userId) {
      const rows = batch.map((e) => ({
        user_id: userId,
        event: e.event,
        props: e.props,
        occurred_at: e.occurredAt,
      }));
      const { error } = await client().from('events').insert(rows);
      if (error) throw new Error(error.message);
    },
  };
}
