// The only place haptics are triggered. Semantic names come from the tokens,
// so every log feels the same and the over-max state gets no extra haptic.

import * as Haptics from 'expo-haptics';

import { haptic } from '@/theme/tokens.ts';

export type HapticName = keyof typeof haptic;

export function playHaptic(name: HapticName): void {
  const kind = haptic[name];
  const run = (): Promise<void> => {
    switch (kind) {
      case 'impactLight':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      case 'impactMedium':
        return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      case 'notificationSuccess':
        return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      case 'selection':
        return Haptics.selectionAsync();
    }
  };
  run().catch(() => {});
}
