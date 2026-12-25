// The craving tiles on Craving Flip (Stage 12): the popular cravings, each with
// the app's own drawing of it, four to a row. They pop in one after another (not with Reduce
// Motion), and one tap starts the flip. Stage 13: a dot under each tile for
// every flip that suits the user, lit once it's made; with all of them made
// the tile turns gold with a star (mastered). Stage 53: a heart on the ones
// from a kitchen they love (those come first). "Surprise me" runs a light over
// them: the tile it's on lifts.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import type { CravingProgress, LibraryCraving } from '@core/flips.ts';
import type { Kitchen } from '@core/kitchens.ts';

import { cravingArt } from '@/art/foodArtFor.ts';
import { useBringBack } from '@/components/bringBack.ts';
import { FoodArt } from '@/components/FoodArt.tsx';
import { Icon } from '@/components/Icon.tsx';
import { TileLabel } from '@/components/TileLabel.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const PER_ROW = 4;
/** Beside the tiles, a few of them again: near what was typed. */
const NEAR_PER_ROW = 3;
const NONE: CravingProgress = { made: 0, total: 0, mastered: false };

export function CravingTiles({
  cravings,
  progress,
  started,
  loved = [],
  near = false,
  lit = null,
  onPick,
}: {
  cravings: readonly LibraryCraving[];
  progress: ReadonlyMap<string, CravingProgress>;
  /** Something is collected: only then do the tiles count, with a dot for each flip. */
  started: boolean;
  loved?: readonly Kitchen[];
  /** The few that come close to a typed craving, in a row of their own. */
  near?: boolean;
  /** The tile the light is on, by its craving. */
  lit?: string | null;
  onPick: (craving: LibraryCraving) => void;
}) {
  // The light starts at the first tiles, so they come into view.
  const bringBack = useBringBack();
  const running = lit !== null;
  useEffect(() => {
    if (running) bringBack(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const perRow = near ? NEAR_PER_ROW : PER_ROW;
  const rows: (LibraryCraving | null)[][] = [];
  for (let i = 0; i < cravings.length; i += perRow) {
    const row: (LibraryCraving | null)[] = cravings.slice(i, i + perRow);
    while (row.length < perRow) row.push(null);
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
                started={started}
                lovedKitchen={craving.kitchens?.find((k) => loved.includes(k)) ?? null}
                order={r * perRow + c}
                lit={craving.key === lit}
                testID={`${near ? 'craving-near' : 'craving-tile'}-${craving.key}`}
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
  started,
  lovedKitchen,
  order,
  lit,
  testID,
  onPick,
}: {
  craving: LibraryCraving;
  progress: CravingProgress;
  started: boolean;
  lovedKitchen: Kitchen | null;
  order: number;
  lit: boolean;
  testID: string;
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
  const [lift] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!lit) {
      const settle = Animated.timing(lift, { toValue: 1, duration: duration.pressIn, useNativeDriver: true });
      settle.start();
      return () => settle.stop();
    }
    lift.setValue(size.tileLift);
  }, [lit, lift]);
  const scale = Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), lift);
  const label = progress.total > 0 ? copy.swap.tileLabel(craving.label, progress.made, progress.total) : craving.label;

  return (
    <Animated.View style={[styles.flex, { opacity: pop, transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={lovedKitchen ? `${label}. ${copy.cook.reason({ kind: 'kitchen', kitchen: lovedKitchen })}` : label}
        onPress={() => onPick(craving)}
        style={({ pressed }) => [styles.tile, progress.mastered ? styles.mastered : null, lit ? styles.lit : null, pressed ? styles.pressed : null]}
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
        <FoodArt name={cravingArt(craving.key)} />
        <TileLabel tone={progress.mastered ? 'gold' : 'default'}>{craving.label}</TileLabel>
        {started && progress.total > 0 ? (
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

const styles = sheet(() => ({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  // Fills its row, so a two-line name never makes one tile taller than its neighbors.
  tile: {
    flexGrow: 1,
    minHeight: size.cravingTile,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    // Next to nothing, so the longest name fits whole on the smallest phone.
    paddingHorizontal: size.hairline,
    gap: spacing.xs,
  },
  mastered: { borderColor: color.gold, backgroundColor: color.goldSoft },
  lit: { borderColor: color.gold, backgroundColor: color.goldSoft },
  pressed: { opacity: opacity.pressed, transform: [{ scale: size.pressScale }], borderColor: color.swap },
  star: { position: 'absolute', top: spacing.xxs, right: spacing.xxs },
  heart: { position: 'absolute', top: spacing.xxs, left: spacing.xxs },
  dots: { flexDirection: 'row', gap: spacing.xs, paddingTop: spacing.xxs },
  dot: { width: size.flipDot, height: size.flipDot, borderRadius: radius.pill },
}));
