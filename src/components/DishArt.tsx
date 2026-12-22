// Where a dish's photo would go, when you haven't snapped it yet: the app's own
// drawing of that kind of food on a pale panel. It's plainly a drawing, so it
// never passes for a photo of the dish.

import { StyleSheet, View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { FoodArt } from './FoodArt.tsx';

export function DishArt({ name, height, testID }: { name: string; height?: number; testID?: string }) {
  return (
    <View style={[styles.panel, height === undefined ? styles.fill : { height }]} testID={testID}>
      <FoodArt name={foodArtFor(name)} fill />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    overflow: 'hidden',
  },
  fill: { flex: 1 },
});
