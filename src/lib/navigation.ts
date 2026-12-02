// Leaving a flow for good (finishing Setup, signing in, signing out, deleting
// the account): the new screen becomes the only one in the stack, so a back
// swipe or the Android back button never lands in a flow that's over.

import { type Href, router } from 'expo-router';

export function startFresh(href: Href): void {
  // Back to the stack's first screen, then swap it for the new one.
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
}
