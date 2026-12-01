// A new level: a card drops in at the top with confetti and a haptic, then
// tucks away on its own (or on a tap). Not a full-screen moment, so it never
// takes the one moment an app open gets.

import { useEffect, useEffectEvent, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy, levelName } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function LevelUpToast({ level, onDone }: { level: number; onDone: () => void }) {
  const reduceMotion = useReduceMotion();
  const [drop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const done = useEffectEvent(() => onDone());

  useEffect(() => {
    playHaptic('milestone');
    if (!reduceMotion) {
      Animated.spring(drop, { toValue: 1, useNativeDriver: true }).start();
    }
    const timer = setTimeout(() => done(), duration.levelUpHold);
    return () => clearTimeout(timer);
  }, [drop, reduceMotion]);

  const translateY = drop.interpolate({ inputRange: [0, 1], outputRange: [-size.ideaCard / 2, 0] });
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Confetti play={!reduceMotion} />
      <Animated.View style={{ transform: [{ translateY }], opacity: drop }}>
        <Pressable testID="level-up" accessibilityRole="button" accessibilityLiveRegion="polite" onPress={onDone} style={styles.card}>
          <View style={styles.medal}>
            <Icon name="trophy" tint={color.onPrimary} />
          </View>
          <View style={styles.text}>
            <AppText variant="title" weight="extrabold" tone="gold">
              {copy.levels.levelUpTitle(level)}
            </AppText>
            <AppText variant="small" weight="semibold">
              {copy.levels.levelUpBody(levelName(level))}
            </AppText>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.surfaceRaised,
    shadowColor: color.gold,
    shadowOpacity: opacity.muted,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  medal: { width: size.levelBadge, height: size.levelBadge, borderRadius: radius.pill, backgroundColor: color.gold, alignItems: 'center', justifyContent: 'center' },
  text: { gap: spacing.xxs, flexShrink: 1 },
});
