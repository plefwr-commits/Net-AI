// Full-screen moments: at most ONE per app open, in this order: milestone,
// then protein win, then weekly recap. Anything not shown waits for the next
// open (a protein win only until midnight, a recap only inside its window).
//
// Moments can also fire right after a meal is logged (the first meal milestone
// shows then). Editing or deleting a meal never fires one.

import type { MilestoneKey } from './milestones.ts';
import type { LocalDate } from './types.ts';

/** Coming back after at least this long in the background counts as a new open. */
export const APP_OPEN_MIN_BACKGROUND_MS = 5 * 60 * 1000;

export type MomentTrigger = 'app_open' | 'meal_logged' | 'meal_changed';

export type Moment =
  | { type: 'milestone'; key: MilestoneKey }
  | { type: 'protein_win'; date: LocalDate }
  | { type: 'weekly_recap'; weekStart: LocalDate };

export interface PendingMoments {
  milestone: MilestoneKey | null;
  proteinWinDate: LocalDate | null;
  recapWeekStart: LocalDate | null;
}

export function pickMoment(
  pending: PendingMoments,
  context: { trigger: MomentTrigger; alreadyShownThisOpen: boolean },
): Moment | null {
  if (context.alreadyShownThisOpen || context.trigger === 'meal_changed') return null;
  if (pending.milestone) return { type: 'milestone', key: pending.milestone };
  if (pending.proteinWinDate) return { type: 'protein_win', date: pending.proteinWinDate };
  if (context.trigger === 'app_open' && pending.recapWeekStart) {
    return { type: 'weekly_recap', weekStart: pending.recapWeekStart };
  }
  return null;
}

/** Cold start, or back to the foreground after APP_OPEN_MIN_BACKGROUND_MS. */
export function isNewAppOpen(backgroundedAtMs: number | null, nowMs: number): boolean {
  return backgroundedAtMs === null || nowMs - backgroundedAtMs >= APP_OPEN_MIN_BACKGROUND_MS;
}
