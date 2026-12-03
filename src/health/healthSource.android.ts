// Health Connect on Android (Stage 26): steps and sleep, read only. Needs the
// Health Connect app (built into Android 14 and up; a Play Store app before).

import { aggregateRecord, getSdkStatus, initialize, readRecords, requestPermission, SdkAvailabilityStatus, SleepStageType } from 'react-native-health-connect';

import type { HealthSource } from './healthTypes.ts';

const NOT_ASLEEP = new Set<number>([SleepStageType.AWAKE, SleepStageType.OUT_OF_BED]);

let ready: Promise<boolean> | null = null;
function init(): Promise<boolean> {
  ready ??= (async () => {
    try {
      if ((await getSdkStatus()) !== SdkAvailabilityStatus.SDK_AVAILABLE) return false;
      return await initialize();
    } catch {
      return false;
    }
  })().then((ok) => {
    if (!ok) ready = null;
    return ok;
  });
  return ready;
}

const range = (start: Date, end: Date) => ({ operator: 'between' as const, startTime: start.toISOString(), endTime: end.toISOString() });

export const healthSource: HealthSource = {
  kind: 'google',
  available: init,
  connect: async () => {
    if (!(await init())) return false;
    try {
      const granted = await requestPermission([
        { accessType: 'read', recordType: 'Steps' },
        { accessType: 'read', recordType: 'SleepSession' },
      ]);
      return granted.some((p) => p.accessType === 'read' && (p.recordType === 'Steps' || p.recordType === 'SleepSession'));
    } catch {
      return false;
    }
  },
  steps: async (start, end) => {
    if (!(await init())) return null;
    try {
      const result = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: range(start, end) });
      return typeof result.COUNT_TOTAL === 'number' ? Math.round(result.COUNT_TOTAL) : null;
    } catch {
      return null;
    }
  },
  sleep: async (start, end) => {
    if (!(await init())) return null;
    try {
      const { records } = await readRecords('SleepSession', { timeRangeFilter: range(start, end) });
      const spans = records.flatMap((r) => {
        const stages = r.stages ?? [];
        // With stages, only the asleep ones count; without, the whole session does.
        const parts = stages.length > 0 ? stages.filter((s) => !NOT_ASLEEP.has(s.stage)) : [r];
        return parts.map((p) => ({ start: new Date(p.startTime).getTime(), end: new Date(p.endTime).getTime() }));
      });
      return spans.length > 0 ? spans : null;
    } catch {
      return null;
    }
  },
};
