// The moment between picking a craving and seeing its flips (Stage 12): the
// craving's drawing rocks inside a glowing ring while three face-down cards
// shimmer. It's brief for a built-in flip and lasts as long as an AI flip
// takes. Still, with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { FoodArtName } from '@/art/foodArt.ts';
import { AppText } from '@/components/AppText.tsx';
import { FoodArt } from '@/components/FoodArt.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function FlipShuffle({ craving, art }: { craving: string; art: FoodArtName }) {
  const reduceMotion = useReduceMotion();
  const [rock] = useState(() => new Animated.Value(0));
  const [shimmer] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;
    const ease = Easing.inOut(Easing.quad);
    const rocking = Animated.loop(
      Animated.sequence([
        Animated.timing(rock, { toValue: 1, duration: duration.flipWobble, easing: ease, useNativeDriver: true }),
        Animated.timing(rock, { toValue: -1, duration: duration.flipWobble * 2, easing: ease, useNativeDriver: true }),
        Animated.timing(rock, { toValue: 0, duration: duration.flipWobble, easing: ease, useNativeDriver: true }),
      ]),
    );
    const shimmering = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: duration.slow, easing: ease, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: duration.slow, easing: ease, useNativeDriver: true }),
      ]),
    );
    rocking.start();
    shimmering.start();
    return () => {
      rocking.stop();
      shimmering.stop();
    };
  }, [rock, shimmer, reduceMotion]);

  const rotate = rock.interpolate({ inputRange: [-1, 1], outputRange: [`-${size.flipWobble}deg`, `${size.flipWobble}deg`] });
  const scale = rock.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.06, 1, 1.06] });

  return (
    <View style={styles.wrap} testID="flip-shuffle" accessibilityLiveRegion="polite">
      <LinearGradient colors={gradient.swap} style={styles.ring}>
        <View style={styles.inner}>
          <Animated.View style={{ transform: [{ rotate }, { scale }] }}>
            <FoodArt name={art} width={size.foodArtBig} />
          </Animated.View>
        </View>
      </LinearGradient>
      <AppText variant="title" weight="bold" align="center">
        {copy.swap.flipping(craving)}
      </AppText>
      <AppText tone="secondary" align="center">
        {copy.swap.shuffleHint}
      </AppText>
      <View style={styles.cards}>
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={[
              styles.card,
              {
                opacity: shimmer.interpolate({
                  inputRange: [0, 1],
                  outputRange: i === 1 ? [opacity.full, opacity.muted] : [opacity.muted, opacity.full],
                }),
              },
            ]}
          >
            <LinearGradient colors={gradient.card} style={StyleSheet.absoluteFill} />
            <AppText variant="title" weight="bold" tone="swap">
              ?
            </AppText>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl },
  ring: {
    width: size.flipArt,
    height: size.flipArt,
    borderRadius: radius.pill,
    padding: spacing.xs,
    shadowColor: color.swap,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  inner: { flex: 1, borderRadius: radius.pill, backgroundColor: color.background, alignItems: 'center', justifyContent: 'center' },
  cards: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.lg },
  card: {
    width: size.cravingTile,
    height: size.cravingTile,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.swapSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
}));
