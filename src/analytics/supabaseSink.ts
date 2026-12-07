// Analytics sink for the Supabase events table. Swapping to PostHog later means
// writing another AnalyticsSink; track() callers don't change.
//
// The table only takes known event names (a check constraint). If an app
// update ships before its migration, a batch with a new name would be refused
// as a whole and retried forever, blocking every event behind it. So a refused
// batch is sent again row by row, and only the rows the table refuses are let
// go; anything else (offline, a server error) still throws, so it's retried.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { AnalyticsSink } from './track.ts';

/** Postgres check_violation: the event name isn't allowed (yet). */
const CHECK_VIOLATION = '23514';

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
      if (!error) return;
      if (error.code !== CHECK_VIOLATION) throw new Error(error.message);
      for (const row of rows) {
        const one = await client().from('events').insert(row);
        if (one.error && one.error.code !== CHECK_VIOLATION) throw new Error(one.error.message);
      }
    },
  };
}
