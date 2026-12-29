// Setup logic, separate from the screens so it can be tested.
//
// Order matters: the age check runs before any user record exists. Under 18
// stops here: nothing is created or saved, and the only trace is an anonymous
// setup_blocked_age event with no props. Only after the check passes is the
// guest (anonymous) user created and the profile saved.

import { checkAge, isGoalAvailable, pregnancyQuestionApplies, validateProfile } from '@core/eligibility.ts';
import { computeTargets, type Targets } from '@core/nutrition.ts';
import { DEFAULT_ACTIVITY } from '@core/activity.ts';
import { feelGoodApplies, type HelpTopic, helpTopicsFor } from '@core/feelGood.ts';
import type { Kitchen } from '@core/kitchens.ts';
import { type Avoid, cleanName, type Diet, type Focus, type Practice } from '@core/personal.ts';
import { DEFAULT_BURN_SHARE } from '@core/workouts.ts';
import type { ActivityLevel, Goal, LocalDate, Sex, UnitPreference } from '@core/types.ts';
import { cmToFtIn, ftInToCm, kgToLb, lbToKg, roundTenth } from '@core/units.ts';
import { isValidLocalDate } from '@core/days.ts';

import type { EventProps } from '@/analytics/track.ts';
import type { AnalyticsEvent } from '@core/events.ts';
import type { Profile } from '@/profile/profile.ts';
import { DEFAULT_CALORIE_VIEW, DEFAULT_HOME_STYLE, DEFAULT_THEME } from '@/theme/look.ts';

export interface SetupDraft {
  goal: Goal | null;
  sex: Sex | null;
  unit: UnitPreference;
  birthMonth: string;
  birthDay: string;
  birthYear: string;
  /** In the selected unit (lb or kg). */
  weight: string;
  heightFt: string;
  heightIn: string;
  heightCm: string;
  pregnantOrBreastfeeding: boolean;
  /** Daily life, not counting workouts. Preset to Some walking. */
  activity: ActivityLevel;
  /** Stage 11, make it yours: a first name (optional), what matters most, how they eat. */
  name: string;
  focus: Focus | null;
  diet: Diet;
  avoid: Avoid[];
  /** Stage 24. */
  practices: Practice[];
  /** Stage 53: the kitchens of the world they love. */
  kitchens: Kitchen[];
  /** Women part 1: what they'd like extra help with. Kept on the phone, never part of the profile. */
  help: HelpTopic[];
}

export const emptyDraft: SetupDraft = {
  goal: null,
  sex: null,
  unit: 'imperial',
  birthMonth: '',
  birthDay: '',
  birthYear: '',
  weight: '',
  heightFt: '',
  heightIn: '',
  heightCm: '',
  pregnantOrBreastfeeding: false,
  activity: DEFAULT_ACTIVITY,
  name: '',
  focus: null,
  diet: 'any',
  avoid: [],
  practices: [],
  kitchens: [],
  help: [],
};

/** Input ranges in each unit, matching BODY_LIMITS (30-350 kg, 100-250 cm). */
export const INPUT_LIMITS = {
  imperial: { weight: { min: 67, max: 771 }, heightIn: { min: 40, max: 98 } },
  metric: { weight: { min: 30, max: 350 }, heightCm: { min: 100, max: 250 } },
} as const;

function num(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '' || !/^\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

export function birthDateOf(draft: SetupDraft): LocalDate | null {
  const m = num(draft.birthMonth);
  const d = num(draft.birthDay);
  const y = num(draft.birthYear);
  if (m === null || d === null || y === null || draft.birthYear.trim().length !== 4) return null;
  const date = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isValidLocalDate(date) ? date : null;
}

export function weightKgOf(draft: SetupDraft): number | null {
  const w = num(draft.weight);
  if (w === null) return null;
  return draft.unit === 'imperial' ? lbToKg(w) : roundTenth(w);
}

export function heightCmOf(draft: SetupDraft): number | null {
  if (draft.unit === 'metric') {
    const cm = num(draft.heightCm);
    return cm === null ? null : roundTenth(cm);
  }
  const ft = num(draft.heightFt);
  const inches = draft.heightIn.trim() === '' ? 0 : num(draft.heightIn);
  if (ft === null || inches === null || inches >= 12) return null;
  return ftInToCm(ft, inches);
}

export type FieldIssue = 'sex' | 'birth' | 'weight' | 'height';

export interface ParsedDraft {
  issues: FieldIssue[];
  goal: Goal | null;
  sex: Sex | null;
  birthDate: LocalDate | null;
  weightKg: number | null;
  heightCm: number | null;
  pregnantOrBreastfeeding: boolean;
}

export function parseDraft(draft: SetupDraft, today: LocalDate): ParsedDraft {
  const birthDate = birthDateOf(draft);
  const weightKg = weightKgOf(draft);
  const heightCm = heightCmOf(draft);
  const pregnant = draft.sex !== null && pregnancyQuestionApplies(draft.sex) && draft.pregnantOrBreastfeeding;
  const issues: FieldIssue[] = [];
  if (!draft.sex) issues.push('sex');
  // Under 18 is not a field problem: Continue stays enabled and the block
  // screen shows when it is tapped.
  const age = birthDate ? checkAge(birthDate, today) : null;
  if (!birthDate || (age && !age.ok && age.reason === 'invalid_birth_date')) issues.push('birth');
  if (weightKg === null || weightKg < 30 || weightKg > 350) issues.push('weight');
  if (heightCm === null || heightCm < 100 || heightCm > 250) issues.push('height');
  return { issues, goal: draft.goal, sex: draft.sex, birthDate, weightKg, heightCm, pregnantOrBreastfeeding: pregnant };
}

/** Lose was chosen and pregnancy is on: they must pick Maintain or Gain first. */
export function needsGoalChange(draft: SetupDraft): boolean {
  return draft.goal !== null && draft.sex !== null && pregnancyQuestionApplies(draft.sex)
    && draft.pregnantOrBreastfeeding && !isGoalAvailable(draft.goal, true);
}

/** Daily life is asked unless pregnant or breastfeeding (their number keeps the Stage 1 factor). */
export function activityApplies(draft: SetupDraft): boolean {
  return !(draft.pregnantOrBreastfeeding && draft.sex !== null && pregnancyQuestionApplies(draft.sex));
}

/** Setup's About you, one question per card (Stage 10). */
export type AboutCard = 'name' | 'you' | 'birth' | 'height' | 'weight' | 'activity' | 'focus' | 'help' | 'eating' | 'kitchens';

/** The help on offer to whoever this plan is for (none for men: they can turn it on in Settings). */
export function helpChoices(draft: SetupDraft): HelpTopic[] {
  return draft.sex !== null && feelGoodApplies(draft.sex) ? helpTopicsFor({ sex: draft.sex, pregnantOrBreastfeeding: draft.pregnantOrBreastfeeding }) : [];
}

export function aboutCards(draft: SetupDraft): AboutCard[] {
  return [
    'name',
    'you',
    'birth',
    'height',
    'weight',
    ...(activityApplies(draft) ? (['activity'] as const) : []),
    'focus',
    ...(helpChoices(draft).length > 0 ? (['help'] as const) : []),
    'eating',
    'kitchens',
  ];
}

/** A card's question is answered well enough to move on (the age itself is checked on Continue). */
export function cardAnswered(card: AboutCard, draft: SetupDraft, today: LocalDate): boolean {
  const issues = parseDraft(draft, today).issues;
  switch (card) {
    case 'name':
    case 'focus':
    case 'help':
    case 'eating':
    case 'kitchens':
      // Optional: Next reads "Skip" until something is picked.
      return true;
    case 'you':
      return draft.sex !== null && !needsGoalChange(draft);
    case 'birth':
      return !issues.includes('birth');
    case 'height':
      return !issues.includes('height');
    case 'weight':
      return !issues.includes('weight');
    case 'activity':
      return true;
  }
}

/** Where About you opens: the question they were on before a reload, but never past one still open. */
export function cardToOpen(saved: AboutCard | null, draft: SetupDraft, today: LocalDate): number {
  if (saved === null) return 0;
  const cards = aboutCards(draft);
  const open = cards.findIndex((card) => !cardAnswered(card, draft, today));
  return Math.max(0, open === -1 ? cards.indexOf(saved) : Math.min(cards.indexOf(saved), open));
}

/** Every field is filled in and in range (the age is checked on Continue). */
export function canContinue(draft: SetupDraft, today: LocalDate): boolean {
  return draft.goal !== null && parseDraft(draft, today).issues.length === 0 && !needsGoalChange(draft);
}

export function profileFromDraft(draft: SetupDraft, today: LocalDate): Profile | null {
  const p = parseDraft(draft, today);
  if (p.issues.length > 0 || !p.goal || !p.sex || !p.birthDate || p.weightKg === null || p.heightCm === null) return null;
  const profile: Profile = {
    goal: p.goal,
    sex: p.sex,
    birthDate: p.birthDate,
    heightCm: p.heightCm,
    weightKg: p.weightKg,
    pregnantOrBreastfeeding: p.pregnantOrBreastfeeding,
    unitPreference: draft.unit,
    reminderEnabled: true,
    targetWeightKg: null,
    pace: 'steady',
    paceCardDismissed: false,
    activityLevel: draft.activity,
    burnShare: DEFAULT_BURN_SHARE,
    homeStyle: DEFAULT_HOME_STYLE,
    calorieView: DEFAULT_CALORIE_VIEW,
    theme: DEFAULT_THEME,
    displayName: cleanName(draft.name),
    focus: draft.focus,
    diet: draft.diet,
    avoid: [...draft.avoid],
    practices: [...draft.practices],
    kitchens: [...draft.kitchens],
    createdAt: null,
  };
  return validateProfile(profile, today).length === 0 ? profile : null;
}

export interface SetupDeps {
  today: LocalDate;
  /** Creates the anonymous guest if there is no user yet. */
  ensureGuest: () => Promise<{ userId: string | null }>;
  saveProfile: (userId: string, profile: Profile) => Promise<Profile>;
  cacheProfile: (profile: Profile) => Promise<void>;
  track: (event: AnalyticsEvent, props?: EventProps) => void;
}

export type SetupResult =
  | { status: 'blocked_age' }
  | { status: 'invalid' }
  | { status: 'pick_goal' }
  | { status: 'failed' }
  | { status: 'done'; profile: Profile; targets: Targets };

/** Runs when the user taps Continue on step 2. */
export async function completeAboutYou(draft: SetupDraft, deps: SetupDeps): Promise<SetupResult> {
  const parsed = parseDraft(draft, deps.today);
  if (parsed.birthDate) {
    const age = checkAge(parsed.birthDate, deps.today);
    if (!age.ok && age.reason === 'under_18') {
      // Nothing is created or saved for someone under 18.
      deps.track('setup_blocked_age');
      return { status: 'blocked_age' };
    }
  }
  if (needsGoalChange(draft)) return { status: 'pick_goal' };
  const profile = profileFromDraft(draft, deps.today);
  if (!profile) return { status: 'invalid' };

  try {
    const { userId } = await deps.ensureGuest();
    if (!userId) return { status: 'failed' };
    const saved = await deps.saveProfile(userId, profile);
    await deps.cacheProfile(saved);
    deps.track('setup_done', { goal: saved.goal, unit: saved.unitPreference });
    if (!saved.pregnantOrBreastfeeding) deps.track('activity_level_set', { level: saved.activityLevel });
    return { status: 'done', profile: saved, targets: computeTargets(saved, deps.today) };
  } catch {
    return { status: 'failed' };
  }
}

/** Switching units converts whatever was already typed. */
export function switchUnits(draft: SetupDraft, unit: UnitPreference): SetupDraft {
  if (unit === draft.unit) return draft;
  const weightKg = weightKgOf(draft);
  const heightCm = heightCmOf(draft);
  const next: SetupDraft = { ...draft, unit };
  if (unit === 'metric') {
    next.weight = weightKg === null ? '' : String(Math.round(weightKg));
    next.heightCm = heightCm === null ? '' : String(Math.round(heightCm));
  } else {
    next.weight = weightKg === null ? '' : String(kgToLb(weightKg));
    if (heightCm === null) {
      next.heightFt = '';
      next.heightIn = '';
    } else {
      const { feet, inches } = cmToFtIn(heightCm);
      next.heightFt = String(feet);
      next.heightIn = String(inches);
    }
  }
  return next;
}
