// The square at the start of a meal: your own photo of it (tap to see it big),
// or a quiet tile saying how it was logged.

import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { copy } from '@/copy/en-US.ts';
import { useMealPhoto } from '@/photos/mealPhotos.ts';
import { color, opacity, radius, size } from '@/theme/tokens.ts';

import { Icon, type IconName } from './Icon.tsx';

export function openPhoto(id: string): void {
  router.push({ pathname: '/photo', params: { id } });
}

export function MealThumb({ meal, icon, tappable = true, testID }: { meal: { id: string; foodName: string }; icon: IconName; tappable?: boolean; testID?: string }) {
  const photo = useMealPhoto(meal);
  if (!photo) {
    return (
      <View style={[styles.tile, styles.plain]}>
        <Icon name={icon} />
      </View>
    );
  }
  const picture = <Image testID={testID} source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />;
  if (!tappable) return <View style={styles.tile}>{picture}<View style={styles.rim} /></View>;
  return (
    <Pressable
      testID={testID ? `${testID}-open` : undefined}
      accessibilityRole="imagebutton"
      accessibilityLabel={copy.photos.of(meal.foodName)}
      hitSlop={size.hitSlop / 2}
      onPress={() => openPhoto(photo.id)}
      style={({ pressed }) => [styles.tile, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      {picture}
      <View pointerEvents="none" style={styles.rim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { width: size.mealThumb, height: size.mealThumb, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  plain: { alignItems: 'center', justifyContent: 'center', borderWidth: size.hairline, borderColor: color.border },
  rim: { ...StyleSheet.absoluteFill, borderRadius: radius.md, borderWidth: size.hairline, borderColor: color.borderStrong },
});
