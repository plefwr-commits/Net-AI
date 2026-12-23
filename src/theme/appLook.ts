// Which of the app's two looks is on: blush marble or white marble (tokens.ts).
// Everyone starts in blush, so the first screens are the same for all. When
// setup is done (or an account is opened on a new phone), men get the white
// marble and everyone else keeps the blush, until they pick one themselves in
// Settings (followedChoice.ts).
//
// The root layout waits for loadAppLook() before drawing anything, and redraws
// everything when the look changes.

import type { Sex } from '@core/types.ts';

import { followedChoice, type FollowedState } from '@/state/followedChoice.ts';
import { createStore, useStore } from '@/state/store.ts';

import { FIRST_LOOK, type Look, LOOKS, wear } from './tokens.ts';
import { paintWebPage } from './webPage.ts';

export type AppLookState = FollowedState<'look', Look>;

export const appLookStore = createStore<AppLookState>({ loaded: false, look: FIRST_LOOK, from: 'start' });

/** Women, and anyone who'd rather not say, keep the blush look. */
export function lookFor(sex: Sex): Look {
  return sex === 'male' ? 'marble' : 'blush';
}

const choice = followedChoice({
  name: 'look',
  key: 'net-ai/look/v1',
  store: appLookStore,
  values: LOOKS,
  first: FIRST_LOOK,
  forSex: lookFor,
  before: (look) => {
    wear(look);
    paintWebPage();
  },
});

export const loadAppLook = choice.load;
export const followLook = choice.follow;
export const pickLook = choice.pick;
export const clearAppLook = choice.clear;

export function useAppLook(): AppLookState {
  return useStore(appLookStore);
}

/** For tests. */
export function resetAppLookForTests(look: Look = FIRST_LOOK): void {
  choice.reset(look);
}
