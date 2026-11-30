// The full-screen moment on screen now, if any. appOpen.ts limits them to one
// per app open; this holds which one is up, so it stays put if Home re-renders
// or remounts, until the user closes it.

import type { Moment } from '@core/moments.ts';
import type { WeeklyRecap } from '@core/recap.ts';

import { createStore } from '@/state/store.ts';

export interface ShownMoment {
  moment: Moment;
  recap: WeeklyRecap | null;
}

export const momentStore = createStore<ShownMoment | null>(null);
