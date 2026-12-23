// The square at the start of a meal: your own photo of it (tap to see it big),
// or, with no photo, the app's own drawing of that kind of food. The drawing is
// plainly a drawing: a real plate is only ever shown with a photo you took.

import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { copy } from '@/copy/en-US.ts';
import { useMealPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size } from '@/theme/tokens.ts';

import { FoodTile } from './FoodArt.tsx';

export function openPhoto(id: string): void {
  router.push({ pathname: '/photo', params: { id } });
}

export function MealThumb({ meal, tappable = true, testID }: { meal: { id: string; foodName: string }; tappable?: boolean; testID?: string }) {
  const photo = useMealPhoto(meal);
  if (!photo) return <FoodTile name={foodArtFor(meal.foodName)} big />;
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

const styles = sheet(() => ({
  tile: { width: size.mealThumb, height: size.mealThumb, borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  rim: { ...StyleSheet.absoluteFill, borderRadius: radius.md, borderWidth: size.hairline, borderColor: color.borderStrong },
}));
