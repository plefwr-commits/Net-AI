// The restaurant finish on a photo that was just taken: the chip that turns it
// on and off, and the finished picture fading in over the one from the camera.

import { Image, Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { setFreshLight } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Sits on a photo, top left. The choice sticks for the next photo too. */
export function FreshLightChip({ on, testID }: { on: boolean; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={copy.photos.freshLight}
      accessibilityHint={copy.photos.freshDetail}
      hitSlop={size.hitSlop}
      onPress={() => {
        playHaptic('tick');
        void setFreshLight(!on);
      }}
      style={({ pressed }) => [styles.chip, on ? styles.on : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name={on ? 'restaurant' : 'restaurant-outline'} tint={on ? color.primary : color.textMuted} small />
      <AppText variant="caption" weight="semibold" tone={on ? 'default' : 'secondary'}>
        {copy.photos.freshLight}
      </AppText>
    </Pressable>
  );
}

/** The finished picture, fading in over the photo under it. */
export function FreshPicture({ uri, testID }: { uri: string; testID?: string }) {
  return (
    <FadeIn key={uri} style={StyleSheet.absoluteFill}>
      <Image testID={testID} source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
    </FadeIn>
  );
}

const styles = sheet(() => ({
  chip: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.md,
    minHeight: size.iconLg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
  },
  on: { backgroundColor: color.chosen, borderColor: color.borderGold },
}));
