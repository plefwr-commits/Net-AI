// The person's own photo of a dish, wherever that dish turns up: their
// cookbook, Chef mode, tonight's plan, an idea they've made before. Never a
// generated picture. With no photo of it yet there is nothing to show (null),
// and the dish's name and numbers are the picture (DESIGN.md, rule 8).

import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { copy } from '@/copy/en-US.ts';
import { FreshPicture } from '@/components/FreshLight.tsx';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size } from '@/theme/tokens.ts';

/** A photo filling its frame, with a gold hairline around it. No `height` fills the space it's given. `fresh` is the same photo relit, on top. */
export function PhotoFrame({ uri, fresh, label, height, children, testID }: { uri: string; fresh?: string | null; label: string; height?: number; children?: ReactNode; testID?: string }) {
  return (
    <View style={[styles.frame, height === undefined ? styles.fill : { height }]} testID={testID}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={label}>
        <Image testID={testID ? `${testID}-image` : undefined} source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        {fresh ? <FreshPicture uri={fresh} testID={testID ? `${testID}-fresh` : undefined} /> : null}
      </View>
      <View pointerEvents="none" style={styles.rim} />
      {children}
    </View>
  );
}

/** Your newest photo of a dish, or nothing. A card that lays itself out for both cases asks useDishPhoto. */
export function DishPhoto({ name, height = size.photoCard, testID }: { name: string; height?: number; testID?: string }) {
  const photo = useDishPhoto(name);
  return photo ? <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={height} testID={testID} /> : null;
}

const styles = sheet(() => ({
  frame: { alignSelf: 'stretch', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  fill: { flex: 1 },
  rim: { ...StyleSheet.absoluteFill, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.borderStrong },
}));
