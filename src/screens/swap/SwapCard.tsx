// One swap card. Cards flip over one at a time; with Reduce Motion they are
// simply there. Name, then the gain line, then calories and protein.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';

import type { SwapOption } from '@core/aiSchemas.ts';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const FACE_DOWN = '90deg';
const FACE_UP = '0deg';

export function SwapCard({ option, index, onPress }: { option: SwapOption; index: number; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  // With Reduce Motion the card is face up from its first frame.
  const [flip] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));

  useEffect(() => {
    if (reduceMotion) {
      flip.setValue(1);
      return;
    }
    const animation = Animated.timing(flip, {
      toValue: 1,
      duration: duration.cardFlip,
      delay: index * duration.cardFlipStagger,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) playHaptic('cardFlip');
    });
    return () => animation.stop();
  }, [flip, index, reduceMotion]);

  const rotateY = flip.interpolate({ inputRange: [0, 1], outputRange: [FACE_DOWN, FACE_UP] });
  const fade = flip.interpolate({ inputRange: [0, 0.4, 1], outputRange: [opacity.none, opacity.full, opacity.full] });

  return (
    <Animated.View style={{ opacity: fade, transform: [{ perspective: size.flipPerspective }, { rotateY }] }}>
      <Pressable
        testID={`swap-card-${index}`}
        accessibilityRole="button"
        accessibilityHint={copy.swap.pickOne}
        onPress={onPress}
        style={({ pressed }) => [styles.card, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <AppText variant="bodyLarge" weight="semibold">
          {option.name}
        </AppText>
        <AppText variant="body" weight="semibold" tone="accent">
          {option.gain_line}
        </AppText>
        <AppText variant="small" tone="muted">
          {copy.swap.cardNumbers(option.calories, option.protein_g)}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
});
