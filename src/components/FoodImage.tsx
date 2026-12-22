// An AI picture of a dish (Stage 16), at a medium size on a rounded card. While
// it loads, and whenever there's no picture, the dish's own art shows instead:
// a warm gradient with its emoji (or a plate) and a soft shimmer. A dish with no
// picture yet is drawn once ("Drawing your dish") and fades in when it's ready.
// Real pictures carry a small "AI picture" tag. Reduce Motion: no shimmer, no fade.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { copy } from '@/copy/en-US.ts';
import { foodImageUri, requestFoodImage } from '@/food/foodImages.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';

export interface FoodImageProps {
  name: string;
  emoji?: string | null;
  height?: number;
  /** The art's colors when there's no picture: protein (amber to gold) or swap (bronze to champagne). */
  tone?: 'protein' | 'swap';
  testID?: string;
}

export function FoodImage(props: FoodImageProps) {
  // A new dish starts fresh.
  return <DishPicture key={props.name} {...props} />;
}

type Phase = 'loading' | 'drawing' | 'shown' | 'art';

function DishPicture({ name, emoji, height = size.foodImage, tone = 'protein', testID }: FoodImageProps) {
  const reduceMotion = useReduceMotion();
  const uri = foodImageUri(name);
  const [phase, setPhase] = useState<Phase>(uri ? 'loading' : 'art');
  const [attempt, setAttempt] = useState(0);
  const [fade] = useState(() => new Animated.Value(0));
  const [shimmer] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion || (phase !== 'loading' && phase !== 'drawing')) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, reduceMotion, shimmer]);

  function onLoad() {
    setPhase('shown');
    if (reduceMotion) fade.setValue(1);
    else Animated.timing(fade, { toValue: 1, duration: duration.slow, useNativeDriver: true }).start();
  }

  function onMissing() {
    if (attempt > 0) {
      setPhase('art');
      return;
    }
    // Not drawn yet: ask for it once, then load it again.
    setPhase('drawing');
    void requestFoodImage(name).then((answer) => {
      if (answer === 'ok') setAttempt(1);
      else setPhase('art');
    });
  }

  const colors = tone === 'swap' ? gradient.swap : gradient.protein;
  const glow = shimmer.interpolate({ inputRange: [0, 1], outputRange: [opacity.none, opacity.muted] });
  const showImage = uri !== null && phase !== 'art' && (phase !== 'drawing' || attempt > 0);

  return (
    <View style={[styles.wrap, { height }]} testID={testID} accessible accessibilityRole="image" accessibilityLabel={copy.food.picture(name)}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.art} testID={testID ? `${testID}-art` : undefined}>
        {emoji ? (
          <AppText variant="display" accessibilityElementsHidden importantForAccessibility="no">
            {emoji}
          </AppText>
        ) : (
          <Icon name="restaurant" tint={color.onPrimary} big />
        )}
        {phase === 'drawing' ? (
          <View style={styles.drawing} testID={testID ? `${testID}-drawing` : undefined}>
            <Icon name="sparkles" tint={color.onPrimary} small />
            <AppText variant="caption" weight="semibold" tone="onPrimary">
              {copy.food.drawing}
            </AppText>
          </View>
        ) : null}
      </View>
      {phase === 'loading' || phase === 'drawing' ? <Animated.View pointerEvents="none" style={[styles.shimmer, { opacity: glow }]} /> : null}
      {showImage ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: phase === 'shown' ? fade : opacity.none }]}>
          <Image
            testID={testID ? `${testID}-image` : undefined}
            source={{ uri: attempt > 0 ? `${uri}?v=${attempt}` : uri }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onLoad={onLoad}
            onError={onMissing}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      ) : null}
      {phase === 'shown' ? (
        <View style={styles.tag} testID={testID ? `${testID}-ai` : undefined}>
          <Icon name="sparkles" tint={color.text} small />
          <AppText variant="caption" weight="semibold">
            {copy.food.aiTag}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.surfaceRaised },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  drawing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.glass,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
  },
  shimmer: { ...StyleSheet.absoluteFill, backgroundColor: color.text },
  tag: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    borderRadius: radius.pill,
    backgroundColor: color.glass,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
});
