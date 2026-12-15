// Server reads and writes for the profile.

import { getSupabase } from '@/lib/supabase.ts';

import { type Profile, profileStore, profileToRow, type ProfileRow, rowToProfile } from './profile.ts';

const BASE_COLUMNS =
  'id, goal, sex, birth_date, height_cm, weight_kg, unit_preference, pregnant_or_breastfeeding, reminder_enabled, target_weight_kg, pace, pace_card_dismissed, activity_level, burn_share, home_style, calorie_view, theme, display_name, focus, diet, avoid, practices, created_at';
const COLUMNS = `${BASE_COLUMNS}, kitchens`;

/**
 * Stage 53: a server without the kitchens column yet (its database update
 * still on the way) answers with an error naming it. The profile then loads
 * and saves without it, and the loved kitchens stay on the phone.
 */
export function missingKitchens(error: { message?: string } | null): boolean {
  return error !== null && /kitchens/i.test(error.message ?? '');
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const db = getSupabase();
  const { data, error } = await db.from('profiles').select(COLUMNS).eq('id', userId).maybeSingle();
  if (missingKitchens(error)) {
    const older = await db.from('profiles').select(BASE_COLUMNS).eq('id', userId).maybeSingle();
    if (older.error) throw new Error(older.error.message);
    return older.data ? { ...rowToProfile(older.data as ProfileRow), kitchens: [...(profileStore.get()?.kitchens ?? [])] } : null;
  }
  if (error) throw new Error(error.message);
  return data ? rowToProfile(data as ProfileRow) : null;
}

/** Creates or replaces the profile. Returns the saved copy (with created_at). */
export async function saveProfile(userId: string, profile: Profile): Promise<Profile> {
  const db = getSupabase();
  const row = profileToRow(userId, profile);
  const { data, error } = await db.from('profiles').upsert(row, { onConflict: 'id' }).select(COLUMNS).single();
  if (missingKitchens(error)) {
    const { kitchens: _kept, ...withoutKitchens } = row;
    const older = await db.from('profiles').upsert(withoutKitchens, { onConflict: 'id' }).select(BASE_COLUMNS).single();
    if (older.error) throw new Error(older.error.message);
    return { ...rowToProfile(older.data as ProfileRow), kitchens: [...profile.kitchens] };
  }
  if (error) throw new Error(error.message);
  return rowToProfile(data as ProfileRow);
}
