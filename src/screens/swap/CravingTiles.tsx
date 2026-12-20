// The craving tiles on Craving Flip (Stage 12): the popular cravings as big
// emoji tiles, four to a row. They pop in one after another (not with Reduce
// Motion), and one tap starts the flip. Stage 13: a dot under each tile for
// every flip that suits the user, lit once it's made; with all of them made
// the tile turns gold with a star (mastered). Stage 53: a heart on the ones
// from a kitchen they love (those come first).

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import type { CravingProgress, LibraryCraving } from '@core/flips.ts';
import type { Kitchen } from '@core/kitchens.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const PER_ROW = 4;
const NONE: CravingProgress = { made: 0, total: 0, mastered: false };

export function CravingTiles({
  cravings,
  progress,
  loved = [],
  onPick,
}: {
  cravings: readonly LibraryCraving[];
  progress: ReadonlyMap<string, CravingProgress>;
  loved?: readonly Kitchen[];
  onPick: (craving: LibraryCraving) => void;
}) {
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
              <Tile
                key={craving.key}
                craving={craving}
                progress={progress.get(craving.key) ?? NONE}
                lovedKitchen={craving.kitchens?.find((k) => loved.includes(k)) ?? null}
                order={r * PER_ROW + c}
                onPick={onPick}
              />
            ) : (
              <View key={`gap-${c}`} style={styles.flex} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Tile({
  craving,
  progress,
  lovedKitchen,
  order,
  onPick,
}: {
  craving: LibraryCraving;
  progress: CravingProgress;
  lovedKitchen: Kitchen | null;
  order: number;
  onPick: (craving: LibraryCraving) => void;
}) {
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
  const label = progress.total > 0 ? copy.swap.tileLabel(craving.label, progress.made, progress.total) : craving.label;

  return (
    <Animated.View style={[styles.flex, { opacity: pop, transform: [{ scale }] }]}>
      <Pressable
        testID={`craving-tile-${craving.key}`}
        accessibilityRole="button"
        accessibilityLabel={lovedKitchen ? `${label}. ${copy.cook.reason({ kind: 'kitchen', kitchen: lovedKitchen })}` : label}
        onPress={() => onPick(craving)}
        style={({ pressed }) => [styles.tile, progress.mastered ? styles.mastered : null, pressed ? styles.pressed : null]}
      >
        {progress.mastered ? (
          <View style={styles.star} testID={`craving-mastered-${craving.key}`}>
            <Icon name="star" tint={color.gold} small />
          </View>
        ) : null}
        {lovedKitchen ? (
          <View style={styles.heart} testID={`craving-loved-${craving.key}`}>
            <Icon name="heart" tint={color.protein} small />
          </View>
        ) : null}
        <AppText variant="headline" align="center" accessibilityElementsHidden importantForAccessibility="no">
          {craving.emoji}
        </AppText>
        {/* One long word ("Hamburguesa") shrinks to fit rather than breaking in half. */}
        <AppText
          variant="caption"
          weight="semibold"
          align="center"
          numberOfLines={craving.label.includes(' ') ? 2 : 1}
          adjustsFontSizeToFit={!craving.label.includes(' ')}
          minimumFontScale={0.7}
          tone={progress.mastered ? 'gold' : 'default'}
        >
          {craving.label}
        </AppText>
        {progress.total > 0 ? (
          <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: progress.total }, (_, i) => (
              <View
                key={i}
                style={[styles.dot, { backgroundColor: i < progress.made ? (progress.mastered ? color.gold : color.swap) : color.swapSoft }]}
              />
            ))}
          </View>
        ) : null}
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
  mastered: { borderColor: color.gold, backgroundColor: color.goldSoft },
  pressed: { opacity: opacity.pressed, transform: [{ scale: size.pressScale }], borderColor: color.swap },
  star: { position: 'absolute', top: spacing.xxs, right: spacing.xxs },
  heart: { position: 'absolute', top: spacing.xxs, left: spacing.xxs },
  dots: { flexDirection: 'row', gap: spacing.xs, paddingTop: spacing.xxs },
  dot: { width: size.flipDot, height: size.flipDot, borderRadius: radius.pill },
});
