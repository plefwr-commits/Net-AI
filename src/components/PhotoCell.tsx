// One of your meal photos in a row or on the wall; tap to see it big.

import { Image, Pressable, StyleSheet, View } from 'react-native';

import { copy } from '@/copy/en-US.ts';
import { usePhoto } from '@/photos/mealPhotos.ts';
import type { MealPhoto } from '@/photos/photoIndex.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { openPhoto } from './MealThumb.tsx';

/** A square, or (`fill`) as tall as the space it's given. */
export function PhotoCell({ photo, fill = false }: { photo: MealPhoto; fill?: boolean }) {
  const shown = usePhoto(photo);
  return (
    <Pressable
      testID={`photo-cell-${photo.id}`}
      accessibilityRole="imagebutton"
      accessibilityLabel={copy.photos.of(photo.name)}
      onPress={() => openPhoto(photo.id)}
      style={({ pressed }) => [styles.cell, fill ? styles.fill : styles.square, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      {shown ? <Image source={{ uri: shown.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      <View pointerEvents="none" style={styles.rim} />
    </Pressable>
  );
}

/** Up to `of` photos side by side, each the same width however many there are. */
export function PhotoRow({ photos, of = 3, testID }: { photos: readonly MealPhoto[]; of?: number; testID?: string }) {
  return (
    <View style={styles.row} testID={testID}>
      {Array.from({ length: of }, (_, i) => (
        <View key={photos[i]?.id ?? i} style={styles.fill}>
          {photos[i] ? <PhotoCell photo={photos[i]} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', gap: spacing.sm },
  fill: { flex: 1 },
  square: { aspectRatio: 1 },
  cell: { width: '100%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  rim: { ...StyleSheet.absoluteFill, borderRadius: radius.md, borderWidth: size.hairline, borderColor: color.border },
}));
