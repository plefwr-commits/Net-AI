// Server reads and writes for the profile.

import { getSupabase } from '@/lib/supabase.ts';

import { type Profile, profileToRow, type ProfileRow, rowToProfile } from './profile.ts';

const COLUMNS =
  'id, goal, sex, birth_date, height_cm, weight_kg, unit_preference, pregnant_or_breastfeeding, reminder_enabled, target_weight_kg, pace, pace_card_dismissed, activity_level, burn_share, home_style, calorie_view, theme, display_name, focus, diet, avoid, practices, created_at';

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase().from('profiles').select(COLUMNS).eq('id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? rowToProfile(data as ProfileRow) : null;
}

/** Creates or replaces the profile. Returns the saved copy (with created_at). */
export async function saveProfile(userId: string, profile: Profile): Promise<Profile> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .upsert(profileToRow(userId, profile), { onConflict: 'id' })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return rowToProfile(data as ProfileRow);
}
