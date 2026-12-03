// Stage 26: a pretend Apple Health for screen tests (tests/ui/setup.ts mocks
// the library with it). Off by default, so other screens never show it.

export interface MockSleepSample {
  startDate: Date;
  endDate: Date;
  value: number;
}

export const healthKitMock: { available: boolean; allow: boolean; steps: number | null; sleep: MockSleepSample[] } = {
  available: false,
  allow: true,
  steps: null,
  sleep: [],
};

export function resetHealthKitMock(): void {
  Object.assign(healthKitMock, { available: false, allow: true, steps: null, sleep: [] });
}
