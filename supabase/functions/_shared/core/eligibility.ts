// Who can use the app, and which choices are open to them.

import { isValidLocalDate } from './days.ts';
import type { BodyProfile, Goal, LocalDate, Sex } from './types.ts';

export const MIN_AGE_YEARS = 18;
export const MAX_AGE_YEARS = 120;

/** Same ranges as the CHECK constraints on profiles (a test keeps them in sync). */
export const BODY_LIMITS = {
  weightKg: { min: 30, max: 350 },
  heightCm: { min: 100, max: 250 },
} as const;

export const ALL_GOALS: readonly Goal[] = ['lose', 'maintain', 'gain'];

/** Whole years between a birth date and a day (a Feb 29 birthday counts from Mar 1). */
export function ageOn(birthDate: LocalDate, on: LocalDate): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}

export type AgeCheck =
  | { ok: true; age: number }
  | { ok: false; reason: 'under_18' | 'invalid_birth_date' };

/**
 * Runs before any user record exists, including the anonymous guest. A failed
 * check means setup cannot finish and nothing is saved.
 */
export function checkAge(birthDate: LocalDate, today: LocalDate): AgeCheck {
  if (!isValidLocalDate(birthDate) || birthDate > today) return { ok: false, reason: 'invalid_birth_date' };
  const age = ageOn(birthDate, today);
  if (age > MAX_AGE_YEARS) return { ok: false, reason: 'invalid_birth_date' };
  if (age < MIN_AGE_YEARS) return { ok: false, reason: 'under_18' };
  return { ok: true, age };
}

/** Female and Prefer not to say see the "Pregnant or breastfeeding?" toggle. */
export function pregnancyQuestionApplies(sex: Sex): boolean {
  return sex === 'female' || sex === 'prefer_not_to_say';
}

/** Lose is not available while pregnant or breastfeeding. */
export function availableGoals(pregnantOrBreastfeeding: boolean): Goal[] {
  return pregnantOrBreastfeeding ? ['maintain', 'gain'] : [...ALL_GOALS];
}

export function isGoalAvailable(goal: Goal, pregnantOrBreastfeeding: boolean): boolean {
  return availableGoals(pregnantOrBreastfeeding).includes(goal);
}

/** Switching to Male clears the pregnancy answer, since the question no longer applies. */
export function withSex<T extends Pick<BodyProfile, 'sex' | 'pregnantOrBreastfeeding'>>(profile: T, sex: Sex): T {
  return {
    ...profile,
    sex,
    pregnantOrBreastfeeding: pregnancyQuestionApplies(sex) ? profile.pregnantOrBreastfeeding : false,
  };
}

export type ProfileIssue =
  | 'under_18'
  | 'invalid_birth_date'
  | 'lose_unavailable_pregnant'
  | 'pregnancy_not_applicable'
  | 'weight_out_of_range'
  | 'height_out_of_range';

/** Every rule a profile must pass, at setup and on every Settings save. */
export function validateProfile(profile: BodyProfile, today: LocalDate): ProfileIssue[] {
  const issues: ProfileIssue[] = [];
  const age = checkAge(profile.birthDate, today);
  if (!age.ok) issues.push(age.reason);
  if (profile.pregnantOrBreastfeeding && !pregnancyQuestionApplies(profile.sex)) {
    issues.push('pregnancy_not_applicable');
  }
  if (!isGoalAvailable(profile.goal, profile.pregnantOrBreastfeeding)) issues.push('lose_unavailable_pregnant');
  const { weightKg, heightCm } = BODY_LIMITS;
  if (!(profile.weightKg >= weightKg.min && profile.weightKg <= weightKg.max)) issues.push('weight_out_of_range');
  if (!(profile.heightCm >= heightCm.min && profile.heightCm <= heightCm.max)) issues.push('height_out_of_range');
  return issues;
}
