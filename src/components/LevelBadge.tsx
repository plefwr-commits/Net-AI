// The level on Home: the level number inside a thin gold ring of XP toward the
// next level. The ring sweeps to its new length when XP comes in.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { LevelProgress } from '@core/levels.ts';

import { copy, levelName } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** `gift`: a gift is waiting to be opened, so a small one sits on the ring. */
export function LevelBadge({ progress, gift = false, onPress }: { progress: LevelProgress; gift?: boolean; onPress?: () => void }) {
  const reduceMotion = useReduceMotion();
  const d = size.levelBadge;
  const stroke = size.levelStroke;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const [sweep] = useState(() => new Animated.Value(progress.progress));
  useEffect(() => {
    if (reduceMotion) {
      sweep.setValue(progress.progress);
      return;
    }
    const move = Animated.timing(sweep, { toValue: progress.progress, duration: duration.ringSweep, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [progress.progress, reduceMotion, sweep]);
  const dashOffset = sweep.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });

  return (
    <Pressable
      testID="level-badge"
      accessibilityRole="button"
      accessibilityLabel={`${copy.levels.badgeLabel(progress.level, levelName(progress.level), progress.intoLevel, progress.forNext)}${gift ? ` ${copy.rewards.gift.arrived}.` : ''}`}
      accessibilityHint={onPress ? copy.rewards.open : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, { width: d, height: d, opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Svg width={d} height={d} style={StyleSheet.absoluteFill}>
        <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={d / 2}
          cy={d / 2}
          r={r}
          stroke={color.gold}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${d / 2} ${d / 2})`}
        />
      </Svg>
      <View style={styles.inner}>
        <AppText variant="bodyLarge" weight="semibold">
          {String(progress.level)}
        </AppText>
      </View>
      {gift ? (
        <View style={styles.gift} testID="level-badge-gift">
          <Icon name="gift" tint={color.onPrimary} small />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  gift: {
    position: 'absolute',
    top: -spacing.xs,
    right: -spacing.xs,
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.background,
    backgroundColor: color.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
}));
