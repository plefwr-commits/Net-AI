// The craving tiles on Craving Flip (Stage 12): the popular cravings as big
// emoji tiles, four to a row. They pop in one after another (not with Reduce
// Motion), and one tap starts the flip.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import type { LibraryCraving } from '@core/flips.ts';

import { AppText } from '@/components/AppText.tsx';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const PER_ROW = 4;

export function CravingTiles({ cravings, onPick }: { cravings: readonly LibraryCraving[]; onPick: (craving: LibraryCraving) => void }) {
  const rows: (LibraryCraving | null)[][] = [];
  for (let i = 0; i < cravings.length; i += PER_ROW) {
    const row: (LibraryCraving | null)[] = cravings.slice(i, i + PER_ROW);
    while (row.length < PER_ROW) row.push(null);
    rows.push(row);
  }
  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((craving, c) =>
            craving ? (
              <Tile key={craving.key} craving={craving} order={r * PER_ROW + c} onPick={onPick} />
            ) : (
              <View key={`gap-${c}`} style={styles.flex} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Tile({ craving, order, onPick }: { craving: LibraryCraving; order: number; onPick: (craving: LibraryCraving) => void }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(pop, {
      toValue: 1,
      duration: duration.pop,
      delay: order * duration.quickStagger,
      easing: Easing.out(Easing.back(1.6)),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [pop, order, reduceMotion]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <Animated.View style={[styles.flex, { opacity: pop, transform: [{ scale }] }]}>
      <Pressable
        testID={`craving-tile-${craving.key}`}
        accessibilityRole="button"
        accessibilityLabel={craving.label}
        onPress={() => onPick(craving)}
        style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null]}
      >
        <AppText variant="headline" align="center" accessibilityElementsHidden importantForAccessibility="no">
          {craving.emoji}
        </AppText>
        <AppText variant="caption" weight="bold" align="center" numberOfLines={2}>
          {craving.label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  tile: {
    minHeight: size.cravingTile,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.swapSoft,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xxs,
    gap: spacing.xxs,
  },
  pressed: { opacity: opacity.pressed, transform: [{ scale: size.pressScale }], borderColor: color.swap },
});
