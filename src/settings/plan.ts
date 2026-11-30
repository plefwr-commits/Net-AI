// The Plan editor in Settings (what the user wants to do, sex, birth date,
// weight, height, pregnant or breastfeeding). Saving recalculates the max (or
// target) and protein, under the same rules as Setup: under 18 can't save, and
// Lose is not available while pregnant or breastfeeding.

import { checkAge, validateProfile } from '@core/eligibility.ts';
import { computeTargets, type Targets } from '@core/nutrition.ts';
import type { LocalDate } from '@core/types.ts';
import { cmToFtIn, kgToLb, roundTenth } from '@core/units.ts';

import type { Profile } from '@/profile/profile.ts';
import { emptyDraft, needsGoalChange, parseDraft, type SetupDraft } from '@/screens/setup/setupFlow.ts';

/** The form, filled in from the saved profile, in the given units. */
export function draftFromProfile(profile: Profile, unit = profile.unitPreference): SetupDraft {
  const [year, month, day] = profile.birthDate.split('-');
  const draft: SetupDraft = {
    ...emptyDraft,
    goal: profile.goal,
    sex: profile.sex,
    unit,
    birthMonth: month,
    birthDay: day,
    birthYear: year,
    pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
  };
  if (unit === 'metric') {
    draft.weight = String(roundTenth(profile.weightKg));
    draft.heightCm = String(Math.round(profile.heightCm));
  } else {
    const { feet, inches } = cmToFtIn(profile.heightCm);
    draft.weight = String(kgToLb(profile.weightKg));
    draft.heightFt = String(feet);
    draft.heightIn = String(inches);
  }
  return draft;
}

export type PlanCheck =
  | { status: 'blocked_age' }
  | { status: 'pick_goal' }
  | { status: 'invalid' }
  | { status: 'ok'; profile: Profile };

/**
 * The profile the form describes. A weight or height the user didn't touch
 * keeps its stored value exactly, so unit rounding never drifts it.
 */
export function planFromDraft(draft: SetupDraft, current: Profile, today: LocalDate): PlanCheck {
  const parsed = parseDraft(draft, today);
  if (parsed.birthDate) {
    const age = checkAge(parsed.birthDate, today);
    if (!age.ok && age.reason === 'under_18') return { status: 'blocked_age' };
  }
  if (needsGoalChange(draft)) return { status: 'pick_goal' };
  if (parsed.issues.length > 0 || !parsed.goal || !parsed.sex || !parsed.birthDate || parsed.weightKg === null || parsed.heightCm === null) {
    return { status: 'invalid' };
  }
  const untouched = draftFromProfile(current, draft.unit);
  const sameHeight =
    draft.unit === 'metric'
      ? draft.heightCm.trim() === untouched.heightCm
      : draft.heightFt.trim() === untouched.heightFt && draft.heightIn.trim() === untouched.heightIn;
  const profile: Profile = {
    ...current,
    goal: parsed.goal,
    sex: parsed.sex,
    birthDate: parsed.birthDate,
    weightKg: draft.weight.trim() === untouched.weight ? current.weightKg : parsed.weightKg,
    heightCm: sameHeight ? current.heightCm : parsed.heightCm,
    pregnantOrBreastfeeding: parsed.pregnantOrBreastfeeding,
    unitPreference: draft.unit,
  };
  return validateProfile(profile, today).length === 0 ? { status: 'ok', profile } : { status: 'invalid' };
}

/** True when saving would change nothing. */
export function isUnchanged(a: Profile, b: Profile): boolean {
  return (
    a.goal === b.goal &&
    a.sex === b.sex &&
    a.birthDate === b.birthDate &&
    a.weightKg === b.weightKg &&
    a.heightCm === b.heightCm &&
    a.pregnantOrBreastfeeding === b.pregnantOrBreastfeeding &&
    a.unitPreference === b.unitPreference
  );
}

export interface PlanDeps {
  today: LocalDate;
  userId: string | null;
  saveProfile: (userId: string, profile: Profile) => Promise<Profile>;
  cacheProfile: (profile: Profile) => Promise<void>;
}

export type PlanSaveResult =
  | Exclude<PlanCheck, { status: 'ok' }>
  | { status: 'failed' }
  | { status: 'saved'; profile: Profile; before: Targets; after: Targets };

export async function savePlan(draft: SetupDraft, current: Profile, deps: PlanDeps): Promise<PlanSaveResult> {
  const check = planFromDraft(draft, current, deps.today);
  if (check.status !== 'ok') return check;
  const before = computeTargets(current, deps.today);
  if (isUnchanged(check.profile, current)) return { status: 'saved', profile: current, before, after: before };
  if (!deps.userId) return { status: 'failed' };
  try {
    const saved = await deps.saveProfile(deps.userId, check.profile);
    await deps.cacheProfile(saved);
    return { status: 'saved', profile: saved, before, after: computeTargets(saved, deps.today) };
  } catch {
    return { status: 'failed' };
  }
}
