// A dish the app is suggesting, in one tappable row: your own photo of it if
// you've made it, otherwise the app's drawing of that kind of food; its name,
// why it's here, and the protein it brings. A tap starts cooking it.

import { Pressable, View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { PhotoFrame } from './DishPhoto.tsx';
import { FoodTile } from './FoodArt.tsx';
import { Icon } from './Icon.tsx';

export interface DishRowProps {
  name: string;
  hook: string;
  /** The protein and the minutes. */
  detail: string;
  accessibilityLabel: string;
  onPress: () => void;
  testID?: string;
  pressTestID?: string;
}

export function DishRow({ name, hook, detail, accessibilityLabel, onPress, testID, pressTestID }: DishRowProps) {
  const photo = useDishPhoto(name);
  return (
    <View testID={testID}>
      <Pressable testID={pressTestID} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={detail} onPress={onPress} style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}>
        {photo ? (
          <View style={styles.photo}>
            <PhotoFrame uri={photo.uri} label={name} />
          </View>
        ) : (
          <FoodTile name={foodArtFor(name)} big />
        )}
        <View style={styles.words}>
          <AppText weight="semibold">{name}</AppText>
          <AppText variant="small" tone="secondary">
            {hook}
          </AppText>
          <AppText variant="small" weight="semibold" tone="protein">
            {detail}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  photo: { width: size.mealThumb, height: size.mealThumb },
  words: { flex: 1, gap: spacing.xxs },
}));
