// The Plan editor in Settings (what the user wants to do, sex, birth date,
// weight, height, pregnant or breastfeeding). Saving recalculates the max (or
// target) and protein, under the same rules as Setup: under 18 can't save, and
// Lose is not available while pregnant or breastfeeding.

import { arrivalWindow, type ArrivalWindow } from '@core/arrival.ts';
import { checkAge, validateProfile } from '@core/eligibility.ts';
import type { AnalyticsEvent } from '@core/events.ts';
import { computeTargets, type Targets } from '@core/nutrition.ts';
import { paceApplies } from '@core/pace.ts';
import { type PaceOption, paceOptions, pacesFlattened } from '@core/paceDial.ts';
import { type PlanChange, reconcilePlan, targetInRange, targetRangeInUnits, targetReached } from '@core/targetWeight.ts';
import type { LocalDate, Pace, UnitPreference } from '@core/types.ts';
import { cmToFtIn, kgToLb, lbToKg, roundTenth } from '@core/units.ts';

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
    // The wheels know June as 6, not 06.
    birthMonth: String(Number(month)),
    birthDay: String(Number(day)),
    birthYear: year,
    pregnantOrBreastfeeding: profile.pregnantOrBreastfeeding,
    activity: profile.activityLevel,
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
    activityLevel: draft.activity,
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
    a.unitPreference === b.unitPreference &&
    a.targetWeightKg === b.targetWeightKg &&
    a.pace === b.pace &&
    a.activityLevel === b.activityLevel
  );
}

// ---------------------------------------------------------------- Pace Dial

/** The target weight as typed (in the user's units) and the dial's position. */
export interface PaceDraft {
  target: string;
  pace: Pace;
}

export function formatTarget(kg: number, unit: UnitPreference): string {
  return unit === 'metric' ? String(roundTenth(kg)) : String(kgToLb(kg));
}

export function paceDraftFromProfile(profile: Profile, unit = profile.unitPreference): PaceDraft {
  return { target: profile.targetWeightKg === null ? '' : formatTarget(profile.targetWeightKg, unit), pace: profile.pace };
}

/** The typed target in kg (to 0.1, as stored), or null if it isn't a number. */
export function parseTargetKg(text: string, unit: UnitPreference): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return unit === 'imperial' ? lbToKg(n) : roundTenth(n);
}

/** Converts a typed target when the units switch. */
export function switchTargetUnits(target: string, from: UnitPreference, to: UnitPreference): string {
  if (from === to) return target;
  const kg = parseTargetKg(target, from);
  return kg === null ? target : formatTarget(kg, to);
}

export type PaceSection =
  /** Maintain, or pregnant or breastfeeding: no dial and no target. */
  | { kind: 'hidden' }
  /** No target fits their weight and height: one neutral line, no dial. */
  | { kind: 'no_range' }
  | {
      kind: 'open';
      range: { min: number; max: number };
      /** 'reached': the saved target, untouched, and the new weight gets there (saving switches to Maintain). */
      target: 'none' | 'ok' | 'out_of_range' | 'reached';
      targetKg: number | null;
      options: PaceOption[];
      selected: PaceOption;
      /** The floor (or the 1% cap) gives two or more paces the same number. */
      flattened: boolean;
      /** Null with no valid target, or under 100 kcal a day of planned change. */
      arrival: ArrivalWindow | null;
    };

/** What the Plan screen shows for target weight and pace, for the body being edited. */
export function paceSection(
  body: Profile,
  paceDraft: PaceDraft,
  unit: UnitPreference,
  today: LocalDate,
  savedTargetKg: number | null = null,
): PaceSection {
  if (!paceApplies(body)) return { kind: 'hidden' };
  const typed = paceDraft.target.trim();
  // The saved target, as shown and not retyped, keeps its exact stored value.
  const untouched = savedTargetKg !== null && typed === formatTarget(savedTargetKg, unit);
  const kg = typed === '' ? null : untouched ? savedTargetKg : parseTargetKg(typed, unit);
  const range = targetRangeInUnits(body.goal, body.weightKg, body.heightCm, unit);
  if (untouched && kg !== null && targetReached(body.goal, body.weightKg, kg)) {
    const options = paceOptions(body, today);
    return {
      kind: 'open',
      range: range ?? { min: 0, max: 0 },
      target: 'reached',
      targetKg: kg,
      options,
      selected: options.find((o) => o.pace === paceDraft.pace) ?? options[1],
      flattened: pacesFlattened(options),
      arrival: null,
    };
  }
  if (!range) return { kind: 'no_range' };
  const target = typed === '' ? 'none' : kg !== null && targetInRange(body.goal, body.weightKg, body.heightCm, kg) ? 'ok' : 'out_of_range';
  const options = paceOptions(body, today);
  const selected = options.find((o) => o.pace === paceDraft.pace) ?? options[1];
  const arrival =
    target === 'ok' && kg !== null ? arrivalWindow({ weightKg: body.weightKg, targetKg: kg, dailyChangeKcal: selected.dailyChangeKcal, today }) : null;
  return { kind: 'open', range, target, targetKg: target === 'ok' ? kg : null, options, selected, flattened: pacesFlattened(options), arrival };
}

export interface PlanDeps {
  today: LocalDate;
  userId: string | null;
  saveProfile: (userId: string, profile: Profile) => Promise<Profile>;
  cacheProfile: (profile: Profile) => Promise<void>;
  track: (event: AnalyticsEvent, props?: Record<string, string>) => void;
}

export type PlanSaveResult =
  | Exclude<PlanCheck, { status: 'ok' }>
  | { status: 'failed' }
  | { status: 'saved'; profile: Profile; before: Targets; after: Targets; change: PlanChange };

/** The whole plan as it would be saved: the body, then the target and pace, made consistent. */
export function nextPlan(
  draft: SetupDraft,
  paceDraft: PaceDraft,
  current: Profile,
  today: LocalDate,
): PlanCheck | { status: 'ok'; profile: Profile; change: PlanChange } {
  const check = planFromDraft(draft, current, today);
  if (check.status !== 'ok') return check;
  const section = paceSection(check.profile, paceDraft, draft.unit, today, current.targetWeightKg);
  if (section.kind === 'open' && section.target === 'out_of_range') return { status: 'invalid' };
  const withPace: Profile = {
    ...check.profile,
    targetWeightKg: section.kind === 'open' ? section.targetKg : check.profile.targetWeightKg,
    pace: section.kind === 'open' ? paceDraft.pace : check.profile.pace,
  };
  const { plan, change } = reconcilePlan(withPace, current);
  return { status: 'ok', profile: plan, change };
}

export async function savePlan(draft: SetupDraft, paceDraft: PaceDraft, current: Profile, deps: PlanDeps): Promise<PlanSaveResult> {
  const next = nextPlan(draft, paceDraft, current, deps.today);
  if (next.status !== 'ok') return next;
  const before = computeTargets(current, deps.today);
  const change = 'change' in next ? next.change : null;
  if (isUnchanged(next.profile, current)) return { status: 'saved', profile: current, before, after: before, change: null };
  if (!deps.userId) return { status: 'failed' };
  let saved: Profile;
  try {
    saved = await deps.saveProfile(deps.userId, next.profile);
    await deps.cacheProfile(saved);
  } catch {
    return { status: 'failed' };
  }
  if (change === 'target_reached') deps.track('target_reached');
  if (saved.activityLevel !== current.activityLevel && !saved.pregnantOrBreastfeeding) {
    deps.track('activity_level_set', { level: saved.activityLevel });
  }
  if (saved.targetWeightKg !== null) {
    if (saved.targetWeightKg !== current.targetWeightKg) deps.track('target_weight_set');
    if (current.targetWeightKg === null) deps.track('pace_set', { pace: saved.pace });
    else if (saved.pace !== current.pace) deps.track('pace_changed', { from: current.pace, to: saved.pace });
  }
  return { status: 'saved', profile: saved, before, after: computeTargets({ ...saved, extraKcal: current.extraKcal }, deps.today), change };
}
