// The web (and anything without a health store): nothing to connect. A test
// page can set window.__NET_AI_FAKE_HEALTH__ = { steps, sleepMinutes } to see
// the connected look in a browser.

import type { HealthSource } from './healthTypes.ts';

interface FakeHealth {
  steps?: number;
  sleepMinutes?: number;
}

const fake = (): FakeHealth | null => {
  const f = (globalThis as { __NET_AI_FAKE_HEALTH__?: unknown }).__NET_AI_FAKE_HEALTH__;
  return f && typeof f === 'object' ? (f as FakeHealth) : null;
};

export const healthSource: HealthSource = {
  get kind() {
    return fake() ? 'apple' : null;
  },
  available: async () => fake() !== null,
  connect: async () => fake() !== null,
  steps: async () => fake()?.steps ?? null,
  sleep: async (_start, end) => {
    const minutes = fake()?.sleepMinutes;
    if (!minutes) return null;
    const wake = end.getTime() - 30 * 60000;
    return [{ start: wake - minutes * 60000, end: wake }];
  },
};
