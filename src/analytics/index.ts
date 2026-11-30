// The app-wide tracker. Everything calls track(); nothing talks to the sink.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AnalyticsEvent } from '@core/events.ts';

import { currentUserId } from '@/auth/session.ts';
import { getSupabase } from '@/lib/supabase.ts';

import { supabaseSink } from './supabaseSink.ts';
import { createTracker, type EventProps, type Tracker } from './track.ts';

let tracker: Tracker | null = null;

export function analytics(): Tracker {
  if (!tracker) {
    tracker = createTracker({ sink: supabaseSink(getSupabase), storage: AsyncStorage, currentUserId });
  }
  return tracker;
}

export function track(event: AnalyticsEvent, props?: EventProps): void {
  analytics().track(event, props);
}

/** For tests. */
export function setTrackerForTests(fake: Tracker | null): void {
  tracker = fake;
}
