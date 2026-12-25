// A dish's picture as wide as its card: the photo they took of it, or its drawing
// with what goes in it popping up around it.

import { View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { drawnIngredients } from '@/art/foodArtFor.ts';
import { copy } from '@/copy/en-US.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

import { PhotoFrame } from './DishPhoto.tsx';
import { FoodArt } from './FoodArt.tsx';
import { PopIn } from './PopIn.tsx';

/** As many as fit around the dish. */
const AROUND = 3;
/** Which side of the dish each one stands on, and whether it's up or down. */
const SPOTS = [
  { side: 'left', up: true },
  { side: 'right', up: false },
  { side: 'right', up: true },
] as const;

const NOTHING: readonly string[] = [];

/** `delayMs`: how long the things around it wait. */
export function DishPanel({ name, art, ingredients = NOTHING, delayMs = 0, testID }: { name: string; art: FoodArtName; ingredients?: readonly string[]; delayMs?: number; testID?: string }) {
  const photo = useDishPhoto(name);
  if (photo) return <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoCard} testID={testID} />;
  const around = drawnIngredients(ingredients, art).slice(0, AROUND);
  return (
    <View style={[styles.panel, { backgroundColor: tileFor(art) }]} testID={testID}>
      <FoodArt name={art} width={size.dinnerArt} />
      {around.map((food, i) => (
        <View key={food} style={[styles.extra, SPOTS[i].side === 'left' ? styles.left : styles.right, SPOTS[i].up ? styles.up : styles.down]}>
          <PopIn delayMs={delayMs + i * duration.flipExtras}>
            <FoodArt name={food} width={size.flipExtra} />
          </PopIn>
        </View>
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  panel: { alignSelf: 'stretch', height: size.photoCard, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  extra: { position: 'absolute' },
  left: { left: spacing.xl },
  right: { right: spacing.xl },
  up: { top: size.flipExtra },
  down: { bottom: size.flipExtraRise },
}));
