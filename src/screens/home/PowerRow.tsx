// Craving Flip and Power Up (Stage 10): two glowing tiles on Home, right under
// the rings, so swapping a craving and logging a workout are one tap away. Each
// shows what it has earned you so far.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, gradient, opacity, radius, size, spacing, withOpacity } from '@/theme/tokens.ts';

function Tile({
  testID,
  icon,
  colors,
  tint,
  title,
  tagline,
  stat,
  chip,
  onPress,
}: {
  testID: string;
  icon: IconName;
  colors: readonly [string, string];
  tint: string;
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
    Animated.spring(scale, { toValue: to, friction: 5, tension: 220, useNativeDriver: true }).start();
  };
  return (
    <Animated.View style={[styles.tileWrap, { transform: [{ scale }], shadowColor: tint }]}>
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
        style={[styles.tile, { borderColor: withOpacity(tint, opacity.hairline * 2) }]}
      >
        <LinearGradient colors={[withOpacity(tint, opacity.soft), withOpacity(tint, opacity.none)]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
        <View style={styles.top}>
          <LinearGradient colors={colors} style={styles.icon}>
            <Icon name={icon} tint={color.onPrimary} big />
          </LinearGradient>
          {chip ? (
            <View style={[styles.chip, { borderColor: tint }]}>
              <AppText variant="caption" weight="semibold" style={{ color: tint }}>
                {chip}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="bodyLarge" weight="semibold">
          {title}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {tagline}
        </AppText>
        <AppText variant="small" weight="semibold" style={{ color: tint }} testID={`${testID}-stat`}>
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
        icon="swap-horizontal"
        colors={gradient.swap}
        tint={color.swap}
        title={copy.flip.name}
        tagline={copy.flip.tagline}
        stat={copy.flip.count(flips)}
        chip={copy.flip.xp}
        onPress={() => router.push('/swap')}
      />
      <Tile
        testID="home-power"
        icon="flash"
        colors={gradient.energy}
        tint={color.workout}
        title={copy.power.name}
        tagline={copy.power.tagline}
        stat={copy.power.thisWeek(powerUpsThisWeek)}
        chip={powerUpXp}
        onPress={() => router.push('/workout')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  tileWrap: { flex: 1, borderRadius: radius.xl, shadowOpacity: opacity.soft, shadowRadius: size.glowBlur / 2, shadowOffset: { width: 0, height: 0 } },
  tile: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: spacing.xs },
  icon: { width: size.statIcon + spacing.md, height: size.statIcon + spacing.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: radius.pill, borderWidth: size.borderWidth, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
});
