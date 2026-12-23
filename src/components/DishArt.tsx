// Where a dish's photo would go, when you haven't snapped it yet: the app's own
// drawing of that kind of food on a pale panel. It's plainly a drawing, so it
// never passes for a photo of the dish.

import { View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

import { FoodArt } from './FoodArt.tsx';

export function DishArt({ name, height, testID }: { name: string; height?: number; testID?: string }) {
  const art = foodArtFor(name);
  return (
    <View style={[styles.panel, height === undefined ? styles.fill : { height }, { backgroundColor: tileFor(art) }]} testID={testID}>
      <FoodArt name={art} fill />
    </View>
  );
}

const styles = sheet(() => ({
  panel: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    overflow: 'hidden',
  },
  fill: { flex: 1 },
}));
