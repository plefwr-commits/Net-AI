// Stage 38: what was shared into the app from another app's share sheet
// ("Share, then Net AI" in TikTok, Instagram, YouTube or Safari). Read once and
// cleared, so the same share never opens twice.

import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';

/** The shared link or words, links first; null when nothing was shared. */
export function takeSharedText(): string | null {
  try {
    const payloads = getSharedPayloads().filter((p) => (p.shareType === 'url' || p.shareType === 'text') && p.value.trim() !== '');
    clearSharedPayloads();
    if (payloads.length === 0) return null;
    const ordered = [...payloads.filter((p) => p.shareType === 'url'), ...payloads.filter((p) => p.shareType === 'text')];
    return ordered.map((p) => p.value.trim()).join('\n');
  } catch {
    // A build without the share extension, or Expo Go.
    return null;
  }
}
