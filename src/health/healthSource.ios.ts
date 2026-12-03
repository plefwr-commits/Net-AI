// Apple Health on iPhone (Stage 26): steps and sleep, read only. Apple never
// says whether reading was allowed, so a "no" just reads as nothing.

import {
  CategoryValueSleepAnalysis,
  isHealthDataAvailable,
  queryCategorySamples,
  queryStatisticsForQuantity,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';

import type { HealthSource } from './healthTypes.ts';

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const ASLEEP = new Set<number>([
  CategoryValueSleepAnalysis.asleepUnspecified,
  CategoryValueSleepAnalysis.asleepCore,
  CategoryValueSleepAnalysis.asleepDeep,
  CategoryValueSleepAnalysis.asleepREM,
]);

const available = () => {
  try {
    return isHealthDataAvailable();
  } catch {
    return false;
  }
};

export const healthSource: HealthSource = {
  kind: 'apple',
  available: async () => available(),
  connect: async () => {
    if (!available()) return false;
    try {
      return await requestAuthorization({ toRead: [STEPS, SLEEP] });
    } catch {
      return false;
    }
  },
  steps: async (start, end) => {
    try {
      const result = await queryStatisticsForQuantity(STEPS, ['cumulativeSum'], { filter: { date: { startDate: start, endDate: end } }, unit: 'count' });
      const n = result.sumQuantity?.quantity;
      return typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : null;
    } catch {
      return null;
    }
  },
  sleep: async (start, end) => {
    try {
      const samples = await queryCategorySamples(SLEEP, { limit: 0, filter: { date: { startDate: start, endDate: end } } });
      const spans = samples.filter((s) => ASLEEP.has(s.value)).map((s) => ({ start: new Date(s.startDate).getTime(), end: new Date(s.endDate).getTime() }));
      return spans.length > 0 ? spans : null;
    } catch {
      return null;
    }
  },
};
