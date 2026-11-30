// The full-screen moment on screen now, if any. appOpen.ts limits them to one
// per app open; this holds which one is up, so it stays put if Home re-renders
// or remounts, until the user closes it.

import type { CheckinContent } from '@core/homeState.ts';
import type { Moment } from '@core/moments.ts';
import type { Targets } from '@core/nutrition.ts';
import type { WeeklyRecap } from '@core/recap.ts';

import { createStore } from '@/state/store.ts';

/** The morning check-in: yesterday's line, then today's numbers and the streak. */
export interface ShownCheckin {
  content: CheckinContent;
  targets: Pick<Targets, 'mode' | 'calories' | 'proteinG'>;
  streak: number;
}

export interface ShownMoment {
  moment: Moment;
  recap: WeeklyRecap | null;
  checkin?: ShownCheckin | null;
}

export const momentStore = createStore<ShownMoment | null>(null);
