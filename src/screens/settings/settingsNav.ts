// Back from a Settings page: to Settings, even when the page was opened on its own.

import { router } from 'expo-router';

export function backToSettings(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/settings');
}
