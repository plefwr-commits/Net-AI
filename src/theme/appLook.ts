// Which of the app's two looks is on: blush marble or white marble (tokens.ts).
// Everyone starts in blush, so the first screens are the same for all. When
// setup is done (or an account is opened on a new phone), men get the white
// marble and everyone else keeps the blush, until they pick one themselves in
// Settings. A pick belongs to this phone, like the language: it stays through
// sign out. It's never sent anywhere.
//
// The root layout waits for loadAppLook() before drawing anything, and redraws
// everything when the look changes.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLayoutEffect } from 'react';

import type { Sex } from '@core/types.ts';

import { useProfile } from '@/profile/profile.ts';
import { createStore, useStore } from '@/state/store.ts';

import { FIRST_LOOK, type Look, LOOKS, wear } from './tokens.ts';
import { paintWebPage } from './webPage.ts';

const KEY = 'net-ai/look/v1';

export interface AppLookState {
  loaded: boolean;
  look: Look;
  /** Where it came from: nobody has said yet, their profile, or their own pick. */
  from: 'start' | 'profile' | 'picked';
}

export const appLookStore = createStore<AppLookState>({ loaded: false, look: FIRST_LOOK, from: 'start' });

/** Women, and anyone who'd rather not say, keep the blush look. */
export function lookFor(sex: Sex): Look {
  return sex === 'male' ? 'marble' : 'blush';
}

function put(look: Look, from: AppLookState['from']): void {
  // Before the screens hear about it, so they redraw in the new colors.
  wear(look);
  paintWebPage();
  appLookStore.set({ loaded: true, look, from });
}

async function keep(look: Look, from: 'profile' | 'picked'): Promise<void> {
  put(look, from);
  // Unsaved, it still holds until the app closes.
  await AsyncStorage.setItem(KEY, JSON.stringify({ look, from })).catch(() => {});
}

let loading: Promise<void> | null = null;

/** Reads the look from last time. Safe to call more than once. */
export function loadAppLook(): Promise<void> {
  loading ??= (async () => {
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { look?: Look; from?: string } | null;
      if (saved?.look && LOOKS.includes(saved.look)) return put(saved.look, saved.from === 'picked' ? 'picked' : 'profile');
    } catch {
      // Unreadable: start again.
    }
    put(FIRST_LOOK, 'start');
  })();
  return loading;
}

/** The first time someone's profile is known, the look follows it. After that it only changes when they change it. */
export async function followProfile(sex: Sex): Promise<void> {
  // Straight away when it can be, so nothing is seen in the other look first.
  if (!appLookStore.get().loaded) await loadAppLook();
  if (appLookStore.get().from === 'start') await keep(lookFor(sex), 'profile');
}

/** For the first screen after setup or signing in: the look is right before it's seen. */
export function useLookOfProfile(): void {
  const sex = useProfile()?.sex;
  useLayoutEffect(() => {
    if (sex) void followProfile(sex);
  }, [sex]);
}

/** Their own pick, in Settings. */
export function pickLook(look: Look): Promise<void> {
  return keep(look, 'picked');
}

/** Signed out or deleted: a look that came from a profile goes with it. Deleting takes a pick too. */
export async function clearAppLook({ erase }: { erase: boolean }): Promise<void> {
  if (!erase && appLookStore.get().from === 'picked') return;
  await AsyncStorage.removeItem(KEY).catch(() => {});
  put(FIRST_LOOK, 'start');
}

export function useAppLook(): AppLookState {
  return useStore(appLookStore);
}

/** For tests. */
export function resetAppLookForTests(look: Look = FIRST_LOOK): void {
  loading = Promise.resolve();
  put(look, look === FIRST_LOOK ? 'start' : 'profile');
}
