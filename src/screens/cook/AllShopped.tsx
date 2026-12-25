// Everything's in the cart: what was on the list drops into a basket, one thing
// after another, and then the confetti. When it was all done before (the page is
// opened again) the basket is simply full. The drawings are only drawings: the
// list is what says what was bought.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { AISLES, type ShoppingItem } from '@core/shopping.ts';

import { BASKET_BACK, BASKET_FRONT } from '@/art/basketArt.ts';
import type { FoodArtName } from '@/art/foodArt.ts';
import { foodArtFor } from '@/art/foodArtFor.ts';
import { AppText } from '@/components/AppText.tsx';
import { useBringBack } from '@/components/bringBack.ts';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Drawing, FoodArt } from '@/components/FoodArt.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, foodArt, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** As many as fit without hiding each other. */
const FITS = 4;
/** What a basket holds when nothing on the list has a drawing of its own. */
const ANY: readonly FoodArtName[] = ['carrot', 'egg', 'cheese'];

/** Where each one stands: from the middle and from the rim, as shares of the basket, and how it leans. For one, two, three or four. */
const PLACES: readonly (readonly { x: number; up: number; lean: number }[])[] = [
  [{ x: 0, up: 0, lean: -6 }],
  [
    { x: -0.15, up: 0, lean: -12 },
    { x: 0.15, up: -0.02, lean: 10 },
  ],
  [
    { x: 0, up: 0.08, lean: 4 },
    { x: -0.2, up: -0.02, lean: -14 },
    { x: 0.2, up: -0.02, lean: 13 },
  ],
  [
    { x: -0.14, up: 0.11, lean: -10 },
    { x: 0.15, up: 0.12, lean: 10 },
    { x: 0.21, up: -0.03, lean: 15 },
    { x: -0.07, up: -0.02, lean: -7 },
  ],
];

/** What goes in: fresh things first, each drawing once. */
export function basketFoods(items: readonly ShoppingItem[]): readonly FoodArtName[] {
  const inOrder = AISLES.flatMap((aisle) => items.filter((i) => i.aisle === aisle));
  const known = [...new Set(inOrder.map((i) => foodArtFor(i.text)))].filter((name) => name !== 'plate');
  return known.length > 0 ? known.slice(0, FITS) : ANY;
}

function Food({ name, place, delayMs, drops }: { name: FoodArtName; place: { x: number; up: number; lean: number }; delayMs: number; drops: boolean }) {
  const [fall] = useState(() => new Animated.Value(drops ? 0 : 1));
  useEffect(() => {
    if (!drops) return;
    const drop = Animated.timing(fall, { toValue: 1, duration: duration.slow, delay: delayMs, easing: Easing.bounce, useNativeDriver: true });
    drop.start();
    return () => {
      drop.stop();
      fall.setValue(1);
    };
  }, [drops, delayMs, fall]);
  return (
    <Animated.View
      style={[
        styles.food,
        {
          left: size.basket * (0.5 + place.x) - size.basketFood / 2,
          top: size.basket * (0.56 - place.up) - size.basketFood * 0.72,
          opacity: fall.interpolate({ inputRange: [0, 0.15], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }),
          transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-size.basketDrop, 0] }) }, { rotate: `${place.lean}deg` }],
        },
      ]}
    >
      <FoodArt name={name} width={size.basketFood} />
    </Animated.View>
  );
}

function Basket({ foods, fills }: { foods: readonly FoodArtName[]; fills: boolean }) {
  const places = PLACES[foods.length - 1];
  const line = (foodArt.lineWidth * size.basketFood) / size.basket;
  // It gives a little as each thing lands.
  const [give] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!fills) return;
    const dip = (toValue: number, ms: number) => Animated.timing(give, { toValue, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true });
    const lands = Animated.sequence([
      Animated.delay(duration.basketWait + duration.fast),
      ...foods.flatMap(() => [dip(1, duration.basketStagger / 3), dip(0, (duration.basketStagger * 2) / 3)]),
    ]);
    lands.start();
    return () => {
      lands.stop();
      give.setValue(0);
    };
  }, [fills, foods, give]);
  return (
    <Animated.View
      testID="shopping-basket"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.basket, { transform: [{ scaleY: give.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }]}
    >
      <Drawing shapes={BASKET_BACK} width={size.basket} lineWidth={line} />
      {foods.map((name, i) => (
        <Food key={name} name={name} place={places[i]} drops={fills} delayMs={duration.basketWait + i * duration.basketStagger} />
      ))}
      <View style={StyleSheet.absoluteFill}>
        <Drawing shapes={BASKET_FRONT} width={size.basket} lineWidth={line} />
      </View>
    </Animated.View>
  );
}

/** `party`: the last thing was ticked just now. */
export function AllShopped({ items, party }: { items: readonly ShoppingItem[]; party: boolean }) {
  const reduceMotion = useReduceMotion();
  const bringBack = useBringBack();
  const [foods] = useState(() => basketFoods(items));
  const [fills] = useState(party && !reduceMotion);
  const full = fills ? duration.basketWait + foods.length * duration.basketStagger : 0;
  return (
    <View
      style={styles.done}
      testID="shopping-all-done"
      onLayout={(e) => {
        if (party) bringBack(e.nativeEvent.layout.y);
      }}
    >
      {party ? <Confetti delayMs={full} /> : null}
      <Basket foods={foods} fills={fills} />
      <FadeIn delayMs={full} rise style={styles.words}>
        <AppText variant="title" weight="bold" tone="gold" align="center">
          {copy.shopping.allShopped}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.shopping.allShoppedDetail}
        </AppText>
      </FadeIn>
    </View>
  );
}

const styles = sheet(() => ({
  done: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.lg,
  },
  words: { gap: spacing.xs, alignSelf: 'stretch' },
  basket: { width: size.basket, height: size.basket, transformOrigin: 'bottom' },
  food: { position: 'absolute', width: size.basketFood, height: size.basketFood },
}));
