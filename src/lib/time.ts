// Device time. Every per-day rule uses the app day in the device's current
// timezone (the day starts at 2am).

import { getCalendars } from 'expo-localization';

import { isValidTimeZone, type LocalDateTime, toAppDay } from '@core/days.ts';

export function deviceTimeZone(): string {
  let zone: string | null | undefined;
  try {
    zone = getCalendars()[0]?.timeZone;
  } catch {
    zone = null;
  }
  if (!zone || !isValidTimeZone(zone)) zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone && isValidTimeZone(zone) ? zone : 'UTC';
}

/** Now, as an app-day time in the device's current timezone. */
export function appNow(nowMs: number = Date.now(), timeZone: string = deviceTimeZone()): LocalDateTime {
  return toAppDay(nowMs, timeZone);
}
