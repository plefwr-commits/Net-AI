// After a log: "+420 cal" and "+48g protein" chips float up off the rings and
// fade, so every log feels like it landed. Skipped with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface Delta {
  /** Changes every log, so each one plays. */
  key: string;
  /** Missing in "Protein only" (Stage 29). */
  calories?: string;
  /** Missing for a workout, which only adds room. */
  protein?: string;
  /** "+38 XP" when the log earned XP (Stage 5). */
  xp?: string;
  /** "+2 new plants" when the log added plants to the week's garden (Stage 43). */
  plants?: string;
}

export function FloatingDelta({ delta }: { delta: Delta | null }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!delta || reduceMotion) return;
    t.setValue(0);
    const rise = Animated.timing(t, { toValue: 1, duration: duration.float, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    rise.start();
    return () => rise.stop();
  }, [delta, reduceMotion, t]);

  if (!delta || reduceMotion) return null;
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -size.floatRise] });
  const scale = t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.6, 1.08, 1] });
  const fade = t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] });

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View style={[styles.row, { opacity: fade, transform: [{ translateY }, { scale }] }]}>
        {delta.calories ? (
          <View style={[styles.chip, { borderColor: color.energyEnd }]}>
            <AppText variant="small" weight="semibold" tone="energy">
              {delta.calories}
            </AppText>
          </View>
        ) : null}
        {delta.protein ? (
          <View style={[styles.chip, { borderColor: color.protein }]}>
            <AppText variant="small" weight="semibold" tone="protein">
              {delta.protein}
            </AppText>
          </View>
        ) : null}
        {delta.plants ? (
          <View style={[styles.chip, { borderColor: color.plantVeg }]}>
            <AppText variant="small" weight="semibold" tone="energy">
              {delta.plants}
            </AppText>
          </View>
        ) : null}
        {delta.xp ? (
          <View style={[styles.chip, { borderColor: color.gold }]}>
            <AppText variant="small" weight="semibold" tone="gold">
              {delta.xp}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = sheet(() => ({
  // Starts near the top of the rings and rises out past them, clear of the big number.
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-start', paddingTop: spacing.xl },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  chip: {
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    backgroundColor: color.glass,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
}));
