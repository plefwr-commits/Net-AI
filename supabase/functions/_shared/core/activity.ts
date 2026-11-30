// Stage 3's activity level: daily life, not counting the workouts a user logs
// (those add to the max separately, so nothing counts twice). Some walking is
// the Stage 1 factor, so nobody's numbers move until they pick another level.
// Pregnant or breastfeeding users never see the picker and keep 1.4.

import type { ActivityLevel, BodyProfile } from './types.ts';

export const ACTIVITY_LEVELS: readonly ActivityLevel[] = ['sitting', 'light', 'active', 'very_active'];
export const DEFAULT_ACTIVITY: ActivityLevel = 'light';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sitting: 1.2,
  light: 1.4,
  active: 1.6,
  very_active: 1.8,
};

/** Whether the picker shows (and the chosen level counts) for this profile. */
export function activityApplies(profile: Pick<BodyProfile, 'pregnantOrBreastfeeding'>): boolean {
  return !profile.pregnantOrBreastfeeding;
}

export function activityFactor(profile: Pick<BodyProfile, 'pregnantOrBreastfeeding' | 'activityLevel'>): number {
  if (!activityApplies(profile)) return ACTIVITY_FACTORS[DEFAULT_ACTIVITY];
  return ACTIVITY_FACTORS[profile.activityLevel ?? DEFAULT_ACTIVITY] ?? ACTIVITY_FACTORS[DEFAULT_ACTIVITY];
}

export function isActivityLevel(value: unknown): value is ActivityLevel {
  return typeof value === 'string' && (ACTIVITY_LEVELS as readonly string[]).includes(value);
}
