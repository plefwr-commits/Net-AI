// App start: restore the session, the cached profile and unsent analytics,
// then decide where to go. The profile is read from the device first so the
// app opens instantly; the server copy is fetched only when there is none.

import { analytics } from '@/analytics/index.ts';
import { retryPendingClaim } from '@/auth/pendingClaim.ts';
import { restoreSession } from '@/auth/session.ts';
import { loadBaby } from '@/baby/baby.ts';
import { isBackendConfigured } from '@/config.ts';
import { loadFirstWeek } from '@/firstWeek/firstWeek.ts';
import { loadComeback } from '@/comeback/comeback.ts';
import { loadFreezes } from '@/freezes/freezes.ts';
import { restoreInvites } from '@/invites/invites.ts';
import { loadSoundSetting } from '@/lib/sounds.ts';
import { primeReduceMotion } from '@/hooks/useReduceMotion.ts';
import { followProfile } from '@/profile/followProfile.ts';
import { cacheProfile, loadCachedProfile } from '@/profile/profile.ts';
import { fetchProfile } from '@/profile/profileApi.ts';
import { createStore } from '@/state/store.ts';

import { startAppOpenTracking } from './appOpen.ts';

export interface BootState {
  ready: boolean;
  hasProfile: boolean;
}

export const bootStore = createStore<BootState>({ ready: false, hasProfile: false });

let started: Promise<void> | null = null;

export function startBoot(): Promise<void> {
  if (!started) started = boot();
  return started;
}

async function boot(): Promise<void> {
  startAppOpenTracking();
  await Promise.all([analytics().restore(), primeReduceMotion(), loadSoundSetting()]);
  if (!isBackendConfigured()) {
    bootStore.set({ ready: true, hasProfile: false });
    return;
  }
  let hasProfile = false;
  try {
    const session = await restoreSession();
    if (session.status === 'ready' && session.userId) {
      // Better help 3: her stage is part of her numbers, so it's read before they're first shown.
      await loadBaby();
      let profile = await loadCachedProfile(session.userId);
      if (!profile) {
        profile = await fetchProfile(session.userId).catch(() => null);
        if (profile) await cacheProfile(profile);
      }
      hasProfile = profile !== null;
      // The look and the words follow the profile the first time it's known, before anything is drawn.
      if (profile) await followProfile(profile.sex);
      // Stage 54: read before Home draws, so a card that hasn't opened yet never flashes in.
      // Stage 57: a month from a friend counts as Plus from the first screen.
      if (hasProfile) await Promise.all([loadFirstWeek(), loadComeback(), loadFreezes(), restoreInvites()]);
      // A guest-to-account move that couldn't finish last time.
      if (!session.isGuest) void retryPendingClaim();
    }
  } catch {
    hasProfile = false;
  }
  bootStore.set({ ready: true, hasProfile });
  void analytics().flush();
}
