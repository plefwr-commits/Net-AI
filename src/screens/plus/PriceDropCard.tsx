// Stage 50: Home's "Price drop unlocked" card. When someone on Plus has
// earned a cheaper month, it shows the old price struck through and the new
// one glowing, with a shine sweeping across. Tap to claim it on the Plus
// screen; "Later" puts it off until tomorrow.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import type { PlusStep } from '@core/plus.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { loopOf } from '@/components/loopOf.ts';
import { PlateView } from '@/components/Material.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { putOffPriceDrop, type PlusView } from '@/plus/plus.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const p = copy.plus;

/** The step to show on Home today, or null. */
export function homeDropStep(view: PlusView, today: string): PlusStep | null {
  if (!view.offered || !view.active || view.claimable === null || view.laterDay === today) return null;
  return view.claimable;
}

function Shine() {
  const reduceMotion = useReduceMotion();
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = loopOf(Animated.timing(x, { toValue: 1, duration: duration.plusShine, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [x, reduceMotion]);
  if (reduceMotion) return null;
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [-size.plusStairTall * 2, size.plusStairTall * 3] });
  return (
    <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX }, { rotate: `${size.plusShineTilt}deg` }] }]}>
      <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

export function PriceDropCard({ view, step, today }: { view: PlusView; step: PlusStep; today: string }) {
  const from = view.labels[view.nextStep ?? view.step ?? 1];
  const to = view.labels[step];
  return (
    <View style={styles.wrap} testID="plus-drop-card">
      <Pressable
        testID="plus-drop-open"
        accessibilityRole="button"
        accessibilityLabel={p.homeLabel(from, to)}
        onPress={() => {
          playHaptic('select');
          router.push({ pathname: '/plus', params: { from: 'home' } });
        }}
        style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : opacity.full })}
      >
        <PlateView colors={gradient.plusDrop} style={styles.card}>
          <Shine />
          <View style={styles.kicker}>
            <Icon name="sparkles" tint={color.onPrimary} small />
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {p.dropKicker}
            </AppText>
          </View>
          <View style={styles.prices}>
            <View>
              <AppText variant="title" weight="bold" tone="onPrimary" testID="plus-drop-card-from">
                {from}
              </AppText>
              <View style={styles.strike} />
            </View>
            <Icon name="arrow-forward" tint={color.onPrimary} />
            <AppText variant="headline" weight="bold" tone="onPrimary" testID="plus-drop-card-to">
              {to}
            </AppText>
            <Icon name="chevron-forward" tint={color.onPrimary} />
          </View>
          <AppText variant="small" weight="semibold" tone="onPrimary">
            {p.homeLine}
          </AppText>
        </PlateView>
      </Pressable>
      <TextLink inline tone="muted" testID="plus-drop-later" label={p.dropLater} onPress={() => putOffPriceDrop(today)} />
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.xs, alignItems: 'flex-end' },
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, overflow: 'hidden', alignSelf: 'stretch' },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  prices: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  strike: { position: 'absolute', left: spacing.none, right: spacing.none, top: '50%', height: size.plusStrike, backgroundColor: color.onPrimary },
  shine: { position: 'absolute', top: -size.plusStairTall, bottom: -size.plusStairTall, width: size.plusStairShort },
}));
