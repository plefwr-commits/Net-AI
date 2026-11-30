// Today's Home numbers outside Home (the Meal ideas deck sends them with its
// request), computed the same way: the last snapshot plus the outbox.

import { toAppDay } from '@core/days.ts';
import { emptyServerSnapshot, type LocalOp, mergeLocal, type ServerSnapshot, toHabitSnapshot } from '@core/homeSnapshot.ts';
import { computeHomeState, type HomeState } from '@core/homeState.ts';

import type { Profile } from '@/profile/profile.ts';

export function todayState(profile: Profile, server: ServerSnapshot | null, ops: readonly LocalOp[], timeZone: string, nowMs = Date.now()): HomeState {
  const merged = mergeLocal(server ?? emptyServerSnapshot(new Date(0).toISOString()), ops, timeZone);
  return computeHomeState(toHabitSnapshot(profile, merged), toAppDay(nowMs, timeZone), { trigger: 'meal_changed', alreadyShownThisOpen: true });
}
