// Steps and sleep from Apple Health or Health Connect (Stage 26). The phone
// reads time spans asleep (a watch and a phone can both record the same night,
// so spans overlap); these turn them into minutes asleep and the check-in's
// hours, which move in half hours.

import { SLEEP_HOURS } from './dayCheckin.ts';

/** A span of time asleep, in milliseconds since the epoch. */
export interface TimeSpan {
  start: number;
  end: number;
}

/** Minutes asleep across the spans, counting overlaps once. */
export function asleepMinutes(spans: readonly TimeSpan[]): number {
  const sorted = spans.filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start).sort((a, b) => a.start - b.start);
  let total = 0;
  let curStart = -Infinity;
  let curEnd = -Infinity;
  for (const s of sorted) {
    if (s.start > curEnd) {
      if (curEnd > curStart) total += curEnd - curStart;
      curStart = s.start;
      curEnd = s.end;
    } else if (s.end > curEnd) {
      curEnd = s.end;
    }
  }
  if (curEnd > curStart) total += curEnd - curStart;
  return Math.round(total / 60000);
}

/** The check-in's hours for a night: to the nearest half hour, within the stepper's range. */
export function stepperHours(minutes: number): number {
  const hours = Math.round((minutes / 60) / SLEEP_HOURS.step) * SLEEP_HOURS.step;
  return Math.max(SLEEP_HOURS.min, Math.min(SLEEP_HOURS.max, hours));
}

/** Whether a night is worth filling in (a nap or a missing watch isn't). */
export function usableNight(minutes: number | null): minutes is number {
  return minutes !== null && minutes >= 60 && minutes <= SLEEP_HOURS.max * 60;
}

