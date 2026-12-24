// The real pieces behind sign-in: Supabase auth, Apple's sheet, the browser,
// and what happens on the phone when a guest moves to an existing account.

import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { analytics, track } from '@/analytics/index.ts';
import { bootStore } from '@/boot/boot.ts';
import { moveFirstWeek } from '@/firstWeek/firstWeek.ts';
import { clearCachedHome } from '@/home/homeData.ts';
import { getSupabase } from '@/lib/supabase.ts';
import { moveScanFixes } from '@/log/scanFixes.ts';
import { moveGifts } from '@/rewards/gifts.ts';
import { forgetOutbox, getOutbox, outboxReady, takeStoredOps } from '@/offline/index.ts';
import { moveMealPhotos } from '@/photos/mealPhotos.ts';
import { loadBaby } from '@/baby/baby.ts';
import { cacheProfile, clearCachedProfile } from '@/profile/profile.ts';
import { fetchProfile } from '@/profile/profileApi.ts';

import { claimGuest } from './pendingClaim.ts';
import type { SignInDeps } from './signIn.ts';

export function authRedirectUrl(): string {
  return Linking.createURL('auth/callback');
}

export async function appleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

async function apple(): ReturnType<SignInDeps['apple']> {
  if (!(await appleSignInAvailable())) return 'unavailable';
  // Apple gets the hash; Supabase checks the raw nonce against it.
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    return credential.identityToken ? { token: credential.identityToken, nonce } : 'unavailable';
  } catch (e) {
    return (e as { code?: string }).code === 'ERR_REQUEST_CANCELED' ? 'cancelled' : 'unavailable';
  }
}

async function openAuthSession(url: string): Promise<string | null> {
  const result = await WebBrowser.openAuthSessionAsync(url, authRedirectUrl());
  return result.type === 'success' ? result.url : null;
}

async function adoptGuest(guestId: string, userId: string): Promise<void> {
  // Changes the guest queued but couldn't send go out as the account.
  const leftovers = await takeStoredOps(guestId);
  await forgetOutbox(guestId, { erase: true });
  await clearCachedHome(guestId);
  await clearCachedProfile(guestId);
  const box = getOutbox();
  await outboxReady();
  for (const op of leftovers) box?.enqueue(op);
  const profile = await fetchProfile(userId).catch(() => null);
  await loadBaby();
  if (profile) await cacheProfile(profile);
  // Stage 54: the guest's first week, if it's theirs to keep.
  await moveFirstWeek(guestId, userId, profile?.createdAt ?? null);
  // Their meal photos live on this phone, so they come along too.
  await moveMealPhotos(guestId, userId);
  // And what they fixed in the photo scan.
  await moveScanFixes(guestId, userId);
  // And their gifts and food cards.
  await moveGifts(guestId, userId);
  bootStore.set({ ready: true, hasProfile: profile !== null });
}

async function loadProfile(userId: string): Promise<boolean> {
  const profile = await fetchProfile(userId);
  if (!profile) return false;
  await loadBaby();
  await cacheProfile(profile);
  bootStore.set({ ready: true, hasProfile: true });
  return true;
}

async function removeNewAccount(): Promise<void> {
  try {
    await getSupabase().functions.invoke('delete-account', { body: {} });
  } finally {
    await getSupabase().auth.signOut({ scope: 'local' });
  }
}

export function signInDeps(): SignInDeps {
  return {
    auth: getSupabase().auth,
    redirectTo: authRedirectUrl(),
    apple,
    openAuthSession,
    flushGuest: async () => {
      await Promise.allSettled([getOutbox()?.flush(), analytics().flush()]);
    },
    claimGuest: async (token) => {
      await claimGuest(token);
    },
    adoptGuest,
    loadProfile,
    removeNewAccount,
    signedUp: (method, path) => track('signup_done', { method, path }),
    now: () => Date.now(),
  };
}
