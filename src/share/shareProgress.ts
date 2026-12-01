// Shares the progress card as an image: capture the card's view to a PNG file,
// then open the phone's share sheet. Where sharing isn't available (some web
// browsers), it says so instead.

import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { track } from '@/analytics/index.ts';

export type ShareResult = 'shared' | 'unavailable' | 'failed';

/** The card's View needs collapsable={false}, or Android may flatten it away before the capture. */
export async function shareProgressCard(card: RefObject<ComponentRef<typeof View> | null>, dialogTitle: string): Promise<ShareResult> {
  try {
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    if (!card.current) return 'failed';
    const uri = await captureRef(card, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
    });
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      UTI: 'public.png',
      dialogTitle,
    });
    track('progress_shared');
    return 'shared';
  } catch {
    return 'failed';
  }
}
