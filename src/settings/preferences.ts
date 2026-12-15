// Units, the reminder switch, the workout share, the look and (Stage 11) the Make it yours
// fields: the phone shows the new value at once and puts the old one back if the save fails.

import { currentUserId } from '@/auth/session.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';

export type PreferencePatch = Partial<
  Pick<Profile, 'unitPreference' | 'reminderEnabled' | 'paceCardDismissed' | 'burnShare' | 'homeStyle' | 'calorieView' | 'theme' | 'displayName' | 'focus' | 'diet' | 'avoid' | 'practices' | 'kitchens'>
>;

const KEYS = ['unitPreference', 'reminderEnabled', 'paceCardDismissed', 'burnShare', 'homeStyle', 'calorieView', 'theme', 'displayName', 'focus', 'diet', 'avoid', 'practices', 'kitchens'] as const;

export async function savePreferences(patch: PreferencePatch): Promise<boolean> {
  const before = profileStore.get();
  const userId = currentUserId();
  if (!before || !userId) return false;
  const next: Profile = { ...before, ...patch };
  await cacheProfile(next);
  try {
    await cacheProfile(await saveProfile(userId, next));
    return true;
  } catch {
    // Put back only what this save changed.
    const restore: Record<string, unknown> = {};
    for (const key of KEYS) if (key in patch) restore[key] = before[key];
    await cacheProfile({ ...(profileStore.get() ?? before), ...restore });
    return false;
  }
}
