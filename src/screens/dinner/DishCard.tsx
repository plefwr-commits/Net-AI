// The one dish that answers "What should I eat?", for now or for tonight: the
// photo the person took of it, or its drawing, what it is, why it was picked,
// and what it takes. It waits under a gold lid. While it's being picked the lid
// rattles as a few others go by, then it lifts, and only then is the dish named.
// The card is its full size from the start, so nothing under it moves. Still, with
// Reduce Motion.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { useBringBack } from '@/components/bringBack.ts';
import { Card } from '@/components/Card.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { Lid } from '@/components/Lid.tsx';
import { PopIn } from '@/components/PopIn.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing, tileFor } from '@/theme/tokens.ts';

const t = copy.dinner;

export interface DishFacts {
  /** Over its name: what it's for, or who. */
  eyebrow: ReactNode;
  name: string;
  hook: string | null;
  /** The need of hers it answers ("One of our quickest."). */
  reason: string | null;
  /** What it takes and what it brings ("25 min, 34g protein on your plate"). */
  facts: readonly string[];
}

function Drawing({ name, pop }: { name: string; pop: boolean }) {
  const art = foodArtFor(name);
  return (
    <View style={[styles.panel, { backgroundColor: tileFor(art) }]} testID="dinner-art">
      {pop ? (
        <PopIn delayMs={duration.lidLift / 3}>
          <FoodArt name={art} width={size.dinnerArt} />
        </PopIn>
      ) : (
        <FoodArt name={art} width={size.dinnerArt} />
      )}
    </View>
  );
}

/** Their own photo of the dish, or its drawing. `pop`: the drawing springs up as its lid lifts. */
export function DishPicture({ name, pop = false }: { name: string; pop?: boolean }) {
  const photo = useDishPhoto(name);
  return photo ? <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoCard} testID="dinner-photo" /> : <Drawing name={name} pop={pop} />;
}

/** The small gold words over a dish's name. */
export function Eyebrow({ children }: { children: string }) {
  return (
    <AppText variant="small" weight="semibold" tone="accent">
      {children}
    </AppText>
  );
}

/**
 * `turning`: the names that go by before the lid lifts (none: it lifts at once).
 * `lid`: it comes under its lid at all; a dish she has already seen is simply there.
 * `id` starts its test IDs.
 */
export function DishCard({ id, dish, turning, lid, children }: { id: 'dinner' | 'eat'; dish: DishFacts; turning: readonly string[]; lid: boolean; children?: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const photo = useDishPhoto(dish.name);
  const bringBack = useBringBack();
  const brought = useRef(false);
  const [turn, setTurn] = useState(0);
  const covered = lid && !reduceMotion;
  const passing = covered ? turning[turn] : undefined;
  useEffect(() => {
    if (passing === undefined) return;
    const timer = setTimeout(() => {
      playHaptic(turn + 1 < turning.length ? 'tick' : 'stepDone');
      setTurn(turn + 1);
    }, duration.dinnerTurn);
    return () => clearTimeout(timer);
  }, [passing, turn, turning.length]);

  const deciding = passing !== undefined;
  const [named] = useState(() => new Animated.Value(covered ? opacity.none : opacity.full));
  useEffect(() => {
    if (deciding) return;
    if (!covered) {
      named.setValue(opacity.full);
      return;
    }
    const arrive = Animated.timing(named, { toValue: opacity.full, duration: duration.normal, delay: duration.lidLift / 4, useNativeDriver: true });
    arrive.start();
    return () => arrive.stop();
  }, [deciding, covered, named]);

  return (
    <Card
      testID={deciding ? `${id}-deciding` : `${id}-dish`}
      onLayout={(event) => {
        // A new dish is worth seeing, even from further down the page. Once: a photo
        // that loads later must not pull the page.
        if (lid && !brought.current) bringBack(event.nativeEvent.layout.y);
        brought.current = true;
      }}
    >
      <View>
        <DishPicture key={deciding ? 'under' : 'out'} name={dish.name} pop={covered && !deciding} />
        {covered ? <Lid hop={deciding ? turn : null} tile={tileFor(foodArtFor(dish.name))} round={photo ? radius.lg : radius.md} /> : null}
      </View>
      <View>
        <Animated.View
          style={[styles.block, { opacity: named }]}
          pointerEvents={deciding ? 'none' : 'auto'}
          accessibilityElementsHidden={deciding}
          importantForAccessibility={deciding ? 'no-hide-descendants' : 'auto'}
          aria-hidden={deciding}
        >
          <View style={styles.words} accessibilityLiveRegion="polite">
            {dish.eyebrow}
            <AppText variant="title" weight="bold" testID={`${id}-name`} accessibilityRole="header">
              {dish.name}
            </AppText>
            {dish.hook ? <AppText tone="secondary">{dish.hook}</AppText> : null}
          </View>
          {dish.reason ? (
            <View style={styles.fact} testID={`${id}-reason`}>
              <Icon name="heart-outline" tint={color.accent} small />
              <AppText weight="semibold" style={styles.flex}>
                {dish.reason}
              </AppText>
            </View>
          ) : null}
          {dish.facts.length > 0 ? (
            <AppText variant="small" weight="semibold" tone="protein" testID={`${id}-facts`}>
              {dish.facts.join(t.factJoin)}
            </AppText>
          ) : null}
          {children}
        </Animated.View>
        {deciding ? (
          <View style={[StyleSheet.absoluteFill, styles.words]}>
            <Eyebrow>{t.deciding}</Eyebrow>
            <AppText variant="title" weight="bold" tone="secondary" numberOfLines={1}>
              {passing}
            </AppText>
          </View>
        ) : null}
      </View>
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
