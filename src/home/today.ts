// Today's Home numbers outside Home (the Meal ideas deck sends them with its
// request; the progress screen reads the days), computed the same way: the
// last snapshot plus the outbox.

import { toAppDay } from '@core/days.ts';
import { emptyServerSnapshot, type LocalOp, type MergedHome, mergeLocal, type ServerSnapshot, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { computeHomeState, type HomeState } from '@core/homeState.ts';

import type { Profile } from '@/profile/profile.ts';

export function homeNow(
  profile: Profile,
  server: ServerSnapshot | null,
  ops: readonly LocalOp[],
  timeZone: string,
  nowMs = Date.now(),
): { merged: MergedHome; state: HomeState } {
  const merged = mergeLocal(server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone);
  const state = computeHomeState(toHabitSnapshot(profile, merged), toAppDay(nowMs, timeZone), { trigger: 'meal_changed', alreadyShownThisOpen: true });
  return { merged, state };
}

export function todayState(profile: Profile, server: ServerSnapshot | null, ops: readonly LocalOp[], timeZone: string, nowMs = Date.now()): HomeState {
  return homeNow(profile, server, ops, timeZone, nowMs).state;
}
