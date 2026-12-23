// Craving Flip and Power Up (Stage 10): two tiles on Home, right under
// the rings, so swapping a craving and logging a workout are one tap away. Each
// shows what it has earned you so far.

import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import type { IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

function Tile({
  testID,
  icon,
  title,
  tagline,
  stat,
  chip,
  onPress,
}: {
  testID: string;
  icon: IconName;
  title: string;
  tagline: string;
  stat: string;
  chip?: string;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (to: number) => {
    if (reduceMotion) return;
    Animated.spring(scale, { toValue: to, friction: 6, tension: 260, useNativeDriver: true }).start();
  };
  return (
    <Animated.View style={[styles.tileWrap, { transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${tagline}. ${stat}`}
        onPressIn={() => press(size.pressScale)}
        onPressOut={() => press(1)}
        onPress={() => {
          playHaptic('select');
          onPress();
        }}
        style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null]}
      >
        <View style={styles.top}>
          <IconTile name={icon} />
          {chip ? (
            <View style={styles.chip}>
              <AppText variant="caption" weight="semibold" tone="secondary">
                {chip}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText weight="semibold">{title}</AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {tagline}
        </AppText>
        <AppText variant="small" weight="semibold" tone="accent" testID={`${testID}-stat`}>
          {stat}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export function PowerRow({ flips, powerUpsThisWeek, powerUpXp }: { flips: number; powerUpsThisWeek: number; powerUpXp?: string }) {
  return (
    <View style={styles.row} testID="power-row">
      <Tile
        testID="home-flip"
        icon="swap-horizontal-outline"
        title={copy.flip.name}
        tagline={copy.flip.tagline}
        stat={copy.flip.count(flips)}
        chip={copy.flip.xp}
        onPress={() => router.push('/swap')}
      />
      <Tile
        testID="home-power"
        icon="flash-outline"
        title={copy.power.name}
        tagline={copy.power.tagline}
        stat={copy.power.thisWeek(powerUpsThisWeek)}
        chip={powerUpXp}
        onPress={() => router.push('/workout')}
      />
    </View>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', gap: spacing.sm },
  tileWrap: { flex: 1 },
  tile: {
    flex: 1,
    gap: spacing.xxs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.sm },
  chip: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
}));
