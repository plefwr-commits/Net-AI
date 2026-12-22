// Saves a preference the moment it's changed, and says so when it couldn't (the
// old value is already back by then). Shared by the Settings pages.

import { useState } from 'react';

import { savePreferences } from './preferences.ts';

export function useSavePreferences() {
  const [saveFailed, setSaveFailed] = useState(false);
  async function save(patch: Parameters<typeof savePreferences>[0]): Promise<boolean> {
    setSaveFailed(false);
    const ok = await savePreferences(patch);
    if (!ok) setSaveFailed(true);
    return ok;
  }
  return { saveFailed, save };
}
