// Units, the reminder switch and the workout share: saved as soon as they change. The phone shows
// the new value at once and puts the old one back if the save fails.

import { currentUserId } from '@/auth/session.ts';
import { cacheProfile, type Profile, profileStore } from '@/profile/profile.ts';
import { saveProfile } from '@/profile/profileApi.ts';

export type PreferencePatch = Partial<Pick<Profile, 'unitPreference' | 'reminderEnabled' | 'paceCardDismissed' | 'burnShare' | 'homeStyle' | 'theme'>>;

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
    const restore: PreferencePatch = {};
    if ('unitPreference' in patch) restore.unitPreference = before.unitPreference;
    if ('reminderEnabled' in patch) restore.reminderEnabled = before.reminderEnabled;
    if ('paceCardDismissed' in patch) restore.paceCardDismissed = before.paceCardDismissed;
    if ('burnShare' in patch) restore.burnShare = before.burnShare;
    if ('homeStyle' in patch) restore.homeStyle = before.homeStyle;
    if ('theme' in patch) restore.theme = before.theme;
    await cacheProfile({ ...(profileStore.get() ?? before), ...restore });
    return false;
  }
}
