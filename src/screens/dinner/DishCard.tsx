// Tonight's dish: the photo the person took of it, or its drawing, what it is,
// why it was picked, and what it takes. When it has just been picked, a few
// dinners turn past first and it lands on this one. Still, with Reduce Motion.

import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

const t = copy.dinner;

export interface DishFacts {
  name: string;
  hook: string | null;
  /** The need of hers it answers ("One of our quickest."). */
  reason: string | null;
  minutes: number | null;
  proteinG: number;
}

function Drawing({ name }: { name: string }) {
  const art = foodArtFor(name);
  return (
    <View style={[styles.panel, { backgroundColor: tileFor(art) }]} testID="dinner-art">
      <FoodArt name={art} width={size.dinnerArt} />
    </View>
  );
}

/** Their own photo of the dish, or its drawing. */
export function DishPicture({ name }: { name: string }) {
  const photo = useDishPhoto(name);
  return photo ? <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoCard} testID="dinner-photo" /> : <Drawing name={name} />;
}

/** `turning`: the names that go by before it lands (none: it's simply there). */
export function DishCard({ dish, turning, children }: { dish: DishFacts; turning: readonly string[]; children?: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const numbersOff = useNumbersOff();
  const [turn, setTurn] = useState(0);
  const passing = reduceMotion ? undefined : turning[turn];
  useEffect(() => {
    if (passing === undefined) return;
    const timer = setTimeout(() => {
      playHaptic(turn + 1 < turning.length ? 'tick' : 'stepDone');
      setTurn(turn + 1);
    }, duration.dinnerTurn);
    return () => clearTimeout(timer);
  }, [passing, turn, turning.length]);

  if (passing !== undefined) {
    return (
      <Card testID="dinner-deciding">
        <Drawing name={passing} />
        <AppText variant="small" weight="semibold" tone="accent">
          {t.deciding}
        </AppText>
        <AppText variant="title" weight="bold" tone="secondary" numberOfLines={1}>
          {passing}
        </AppText>
      </Card>
    );
  }
  const facts = [dish.minutes === null ? null : t.minutes(dish.minutes), numbersOff ? null : t.onYourPlate(dish.proteinG)].filter((x): x is string => x !== null);
  return (
    <Card testID="dinner-dish">
      <FadeIn style={styles.block}>
        <DishPicture name={dish.name} />
        <View style={styles.words} accessibilityLiveRegion="polite">
          <AppText variant="small" weight="semibold" tone="accent">
            {t.tonight}
          </AppText>
          <AppText variant="title" weight="bold" testID="dinner-name" accessibilityRole="header">
            {dish.name}
          </AppText>
          {dish.hook ? <AppText tone="secondary">{dish.hook}</AppText> : null}
        </View>
        {dish.reason ? (
          <View style={styles.fact} testID="dinner-reason">
            <Icon name="heart-outline" tint={color.accent} small />
            <AppText weight="semibold" style={styles.flex}>
              {dish.reason}
            </AppText>
          </View>
        ) : null}
        {facts.length > 0 ? (
          <AppText variant="small" weight="semibold" tone="protein" testID="dinner-facts">
            {facts.join(copy.dinner.factJoin)}
          </AppText>
        ) : null}
        {children}
      </FadeIn>
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.md },
  words: { gap: spacing.xxs },
  panel: { alignSelf: 'stretch', height: size.dinnerPanel, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
