// Full-screen moments: at most ONE per app open, in this order: milestone,
// weekly recap, morning check-in, protein win (Stage 2 order). Anything not
// shown waits for the next open, inside its own window: a protein win until the
// app day ends, a recap until Monday's app day ends, and a check-in never comes
// back (the morning's first open uses it up, shown or not).
//
// Moments can also fire right after a meal is logged (the first meal milestone
// shows then). The recap and check-in only show on an app open. Editing or
// deleting a meal never fires one.

import type { MilestoneKey } from './milestones.ts';
import type { LocalDate } from './types.ts';

/** Coming back after at least this long in the background counts as a new open. */
export const APP_OPEN_MIN_BACKGROUND_MS = 5 * 60 * 1000;

export type MomentTrigger = 'app_open' | 'meal_logged' | 'meal_changed';

export type Moment =
  | { type: 'milestone'; key: MilestoneKey }
  | { type: 'weekly_recap'; weekStart: LocalDate }
  | { type: 'checkin'; date: LocalDate }
  | { type: 'protein_win'; date: LocalDate };

export interface PendingMoments {
  milestone: MilestoneKey | null;
  recapWeekStart: LocalDate | null;
  /** Set only on the open that may show this app day's check-in. */
  checkinDate: LocalDate | null;
  proteinWinDate: LocalDate | null;
}

export function pickMoment(
  pending: PendingMoments,
  context: { trigger: MomentTrigger; alreadyShownThisOpen: boolean },
): Moment | null {
  if (context.alreadyShownThisOpen || context.trigger === 'meal_changed') return null;
  const onOpen = context.trigger === 'app_open';
  if (pending.milestone) return { type: 'milestone', key: pending.milestone };
  if (onOpen && pending.recapWeekStart) return { type: 'weekly_recap', weekStart: pending.recapWeekStart };
  if (onOpen && pending.checkinDate) return { type: 'checkin', date: pending.checkinDate };
  if (pending.proteinWinDate) return { type: 'protein_win', date: pending.proteinWinDate };
  return null;
}

/** Cold start, or back to the foreground after APP_OPEN_MIN_BACKGROUND_MS. */
export function isNewAppOpen(backgroundedAtMs: number | null, nowMs: number): boolean {
  return backgroundedAtMs === null || nowMs - backgroundedAtMs >= APP_OPEN_MIN_BACKGROUND_MS;
}
