// What a phone's health store gives the app (Stage 26): Apple Health on
// iPhone, Health Connect on Android, nothing on the web.

import type { TimeSpan } from '@core/healthSync.ts';

export type HealthKind = 'apple' | 'google';

export interface HealthSource {
  /** Which store this phone has, or null when there's none (the web). */
  kind: HealthKind | null;
  /** Whether the store is on this phone and ready. */
  available(): Promise<boolean>;
  /** Shows the phone's own permission sheet; true when the app may read. */
  connect(): Promise<boolean>;
  /** Steps between two times, or null when there's nothing to read. */
  steps(start: Date, end: Date): Promise<number | null>;
  /** The spans asleep between two times (awake and in-bed time left out), or null. */
  sleep(start: Date, end: Date): Promise<TimeSpan[] | null>;
}
