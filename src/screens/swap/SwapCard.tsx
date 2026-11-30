// One swap card. Cards flip over one at a time; with Reduce Motion they are
// simply there. Name, then the gain line, then calories and protein.

import { useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import type { SwapOption } from '@core/aiSchemas.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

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
        <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.top}>
          <View style={styles.number}>
            <AppText variant="small" weight="extrabold" tone="swap">
              {String(index + 1)}
            </AppText>
          </View>
          <AppText variant="bodyLarge" weight="extrabold" style={styles.name}>
            {option.name}
          </AppText>
          <Icon name="chevron-forward" tint={color.swap} />
        </View>
        <AppText variant="body" weight="bold" tone="swap">
          {option.gain_line}
        </AppText>
        <View style={styles.chips}>
          <View style={[styles.chip, { backgroundColor: color.proteinSoft }]}>
            <AppText variant="small" weight="extrabold" tone="protein">
              {copy.swap.proteinChip(option.protein_g)}
            </AppText>
          </View>
          <View style={[styles.chip, { backgroundColor: color.accentSoft }]}>
            <AppText variant="small" weight="bold">
              {copy.swap.caloriesChip(option.calories)}
            </AppText>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.swapSoft,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
  number: {
    width: size.iconLg,
    height: size.iconLg,
    borderRadius: radius.pill,
    backgroundColor: color.swapSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
});
