// The user's profile as the app holds it, and its mapping to the profiles row.
// A copy is cached on the device so Home can render before the network answers.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_ACTIVITY, isActivityLevel } from '@core/activity.ts';
import { type Avoid, cleanAvoids, cleanName, cleanPractices, type Diet, type Focus, isDiet, isFocus, type Practice } from '@core/personal.ts';
import { cleanKitchens, type Kitchen } from '@core/kitchens.ts';
import { DEFAULT_BURN_SHARE } from '@core/workouts.ts';
import type { ActivityLevel, BodyProfile, LocalDate, Pace, UnitPreference } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';
import { DEFAULT_HOME_STYLE, DEFAULT_CALORIE_VIEW, isCalorieView, type CalorieView, DEFAULT_THEME, type HomeStyle, isHomeStyle, isThemeName } from '@/theme/look.ts';
import type { ThemeName } from '@/theme/tokens.ts';

export type { Pace } from '@core/types.ts';

export interface Profile extends BodyProfile {
  unitPreference: UnitPreference;
  reminderEnabled: boolean;
  targetWeightKg: number | null;
  pace: Pace;
  paceCardDismissed: boolean;
  activityLevel: ActivityLevel;
  /** Percent of logged workout burn added to the day's max (0 to 100). */
  burnShare: number;
  /** How Home shows the day (Stage 5). */
  homeStyle: HomeStyle;
  /** What leads on Home (Stage 29). */
  calorieView: CalorieView;
  theme: ThemeName;
  /** Stage 11, make it yours: a first name for greetings (null: not given), what matters most, how they eat. */
  displayName: string | null;
  focus: Focus | null;
  diet: Diet;
  avoid: Avoid[];
  /** Stage 24: kosher, halal, keto and the rest. */
  practices: Practice[];
  /** Stage 53: the kitchens of the world they love (their dishes come first; nothing is ruled out). */
  kitchens: Kitchen[];
  /** When Setup finished (ISO). The check-in never shows on that app day. */
  createdAt: string | null;
  /**
   * Better help 3: whether suggested food keeps to what's safe while pregnant,
   * once she has said where she is (src/baby). Worked out on the phone, like
   * extraKcal, and never sent.
   */
  carefulFood?: boolean;
}

export interface ProfileRow {
  id: string;
  goal: Profile['goal'];
  sex: Profile['sex'];
  birth_date: LocalDate;
  height_cm: number | string;
  weight_kg: number | string;
  unit_preference: UnitPreference;
  pregnant_or_breastfeeding: boolean;
  reminder_enabled: boolean;
  target_weight_kg: number | string | null;
  pace: Pace;
  pace_card_dismissed: boolean;
  activity_level?: ActivityLevel;
  burn_share?: number;
  home_style?: HomeStyle;
  calorie_view?: CalorieView;
  theme?: ThemeName;
  display_name?: string | null;
  focus?: string | null;
  diet?: string;
  avoid?: string[];
  practices?: string[];
  kitchens?: string[];
  created_at?: string | null;
}


export function rowToProfile(row: ProfileRow): Profile {
  return {
    goal: row.goal,
    sex: row.sex,
    birthDate: row.birth_date,
    heightCm: Number(row.height_cm),
    weightKg: Number(row.weight_kg),
    pregnantOrBreastfeeding: row.pregnant_or_breastfeeding,
    unitPreference: row.unit_preference,
    reminderEnabled: row.reminder_enabled,
    targetWeightKg: row.target_weight_kg === null ? null : Number(row.target_weight_kg),
    pace: row.pace,
    paceCardDismissed: row.pace_card_dismissed,
    activityLevel: isActivityLevel(row.activity_level) ? row.activity_level : DEFAULT_ACTIVITY,
    burnShare: typeof row.burn_share === 'number' ? row.burn_share : DEFAULT_BURN_SHARE,
    homeStyle: isHomeStyle(row.home_style) ? row.home_style : DEFAULT_HOME_STYLE,
    calorieView: isCalorieView(row.calorie_view) ? row.calorie_view : DEFAULT_CALORIE_VIEW,
    theme: isThemeName(row.theme) ? row.theme : DEFAULT_THEME,
    displayName: cleanName(row.display_name),
    focus: isFocus(row.focus) ? row.focus : null,
    diet: isDiet(row.diet) ? row.diet : 'any',
    avoid: cleanAvoids(row.avoid),
    practices: cleanPractices(row.practices),
    kitchens: cleanKitchens(row.kitchens),
    createdAt: row.created_at ?? null,
  };
}

/** Fills fields a profile cached by an older version of the app doesn't have. */
export function withProfileDefaults(p: Profile): Profile {
  return {
    ...p,
    activityLevel: isActivityLevel(p.activityLevel) ? p.activityLevel : DEFAULT_ACTIVITY,
    burnShare: typeof p.burnShare === 'number' ? p.burnShare : DEFAULT_BURN_SHARE,
    homeStyle: isHomeStyle(p.homeStyle) ? p.homeStyle : DEFAULT_HOME_STYLE,
    calorieView: isCalorieView(p.calorieView) ? p.calorieView : DEFAULT_CALORIE_VIEW,
    theme: isThemeName(p.theme) ? p.theme : DEFAULT_THEME,
    displayName: cleanName(p.displayName),
    focus: isFocus(p.focus) ? p.focus : null,
    diet: isDiet(p.diet) ? p.diet : 'any',
    avoid: cleanAvoids(p.avoid),
    practices: cleanPractices(p.practices),
    kitchens: cleanKitchens(p.kitchens),
  };
}

/** The columns the app writes. created_at is set by the database. */
export function profileToRow(userId: string, p: Profile): Omit<ProfileRow, 'created_at'> {
  return {
    id: userId,
    goal: p.goal,
    sex: p.sex,
    birth_date: p.birthDate,
    height_cm: p.heightCm,
    weight_kg: p.weightKg,
    unit_preference: p.unitPreference,
    pregnant_or_breastfeeding: p.pregnantOrBreastfeeding,
    reminder_enabled: p.reminderEnabled,
    target_weight_kg: p.targetWeightKg,
    pace: p.pace,
    pace_card_dismissed: p.paceCardDismissed,
    activity_level: p.activityLevel,
    burn_share: p.burnShare,
    home_style: p.homeStyle,
    calorie_view: p.calorieView,
    theme: p.theme,
    display_name: cleanName(p.displayName),
    focus: p.focus,
    diet: p.diet,
    avoid: [...p.avoid],
    practices: [...p.practices],
    kitchens: [...p.kitchens],
  };
}

export const PROFILE_CACHE_KEY = 'net-ai/profile/v1';

/** The cache is per user, so a different account on the same phone never sees it. */
function cacheKey(userId: string): string {
  return `${PROFILE_CACHE_KEY}/${userId}`;
}

export const profileStore = createStore<Profile | null>(null);

/** What her stage changes: extra food in her day, and the careful food rules. Null when she hasn't said. */
export interface StageNumbers {
  extraKcal: number;
  carefulFood: boolean;
}

let stage: StageNumbers | null = null;

/** The profile with today's stage on it, and nothing left from an earlier one. */
function withStage(profile: Profile): Profile {
  if (profile.extraKcal === stage?.extraKcal && profile.carefulFood === stage?.carefulFood) return profile;
  const { extraKcal: _e, carefulFood: _c, ...rest } = profile;
  return stage ? { ...rest, ...stage } : rest;
}

/** Called by src/baby when her stage is read, changes, or moves on with the days. */
export function setStageNumbers(next: StageNumbers | null): void {
  stage = next;
  const profile = profileStore.get();
  if (profile) profileStore.set(withStage(profile));
}

export function useProfile(): Profile | null {
  return useStore(profileStore);
}

export async function cacheProfile(profile: Profile): Promise<void> {
  profileStore.set(withStage(profile));
  const userId = currentUserId();
  if (!userId) return;
  try {
    await AsyncStorage.setItem(cacheKey(userId), JSON.stringify(profile));
  } catch {
    // The cache is a convenience; the server copy is the source of truth.
  }
}

export async function loadCachedProfile(userId: string): Promise<Profile | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(userId));
    const profile = raw ? withProfileDefaults(JSON.parse(raw) as Profile) : null;
    if (profile) profileStore.set(withStage(profile));
    return profile;
  } catch {
    return null;
  }
}

export async function clearCachedProfile(userId: string | null): Promise<void> {
  profileStore.set(null);
  if (!userId) return;
  try {
    await AsyncStorage.removeItem(cacheKey(userId));
  } catch {
    // ignore
  }
}
