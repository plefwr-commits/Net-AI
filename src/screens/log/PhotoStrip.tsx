// The photo just taken, held on to while its food is picked another way (a
// guess, the search, the barcode): small, with a way to leave it out.

import { Image, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { type SnappedPhoto, useFreshLight } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function PhotoStrip({ photo, onLeaveOut, onAgain }: { photo: SnappedPhoto; onLeaveOut: () => void; onAgain?: () => void }) {
  const freshLight = useFreshLight();
  return (
    <View style={styles.strip} testID="photo-strip">
      <Image source={{ uri: (freshLight && photo.fresh) || photo.uri }} style={styles.picture} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={styles.words}>
        <AppText variant="small" weight="semibold">
          {copy.photos.carried}
        </AppText>
        {onAgain ? <TextLink inline testID="photo-again" label={copy.photos.another} onPress={onAgain} /> : null}
      </View>
      <Pressable
        testID="photo-strip-out"
        accessibilityRole="button"
        accessibilityLabel={copy.photos.leaveOut}
        hitSlop={size.hitSlop}
        onPress={onLeaveOut}
        style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
      >
        <Icon name="close" tint={color.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  picture: { width: size.statPhoto, height: size.statPhoto, borderRadius: radius.md, backgroundColor: color.surfaceRaised },
  words: { flex: 1 },
}));
