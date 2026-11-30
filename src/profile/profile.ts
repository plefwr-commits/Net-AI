// The user's profile as the app holds it, and its mapping to the profiles row.
// A copy is cached on the device so Home can render before the network answers.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { BodyProfile, LocalDate, UnitPreference } from '@core/types.ts';

import { currentUserId } from '@/auth/session.ts';
import { createStore, useStore } from '@/state/store.ts';

export type Pace = 'relaxed' | 'steady' | 'fast';

export interface Profile extends BodyProfile {
  unitPreference: UnitPreference;
  reminderEnabled: boolean;
  targetWeightKg: number | null;
  pace: Pace;
  paceCardDismissed: boolean;
  /** When Setup finished (ISO). The check-in never shows on that app day. */
  createdAt: string | null;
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
    createdAt: row.created_at ?? null,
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
  };
}

export const PROFILE_CACHE_KEY = 'net-ai/profile/v1';

/** The cache is per user, so a different account on the same phone never sees it. */
function cacheKey(userId: string): string {
  return `${PROFILE_CACHE_KEY}/${userId}`;
}

export const profileStore = createStore<Profile | null>(null);

export function useProfile(): Profile | null {
  return useStore(profileStore);
}

export async function cacheProfile(profile: Profile): Promise<void> {
  profileStore.set(profile);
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
    const profile = raw ? (JSON.parse(raw) as Profile) : null;
    if (profile) profileStore.set(profile);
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
