// A small orb that fills from the bottom with brushed gold: one per day on
// Home, and big in the day sheet. Full days get a star; today wears a bright
// outline; days still to come are hollow. The fill rises on first show
// (instant with Reduce Motion). No glow.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, size } from '@/theme/tokens.ts';

import { Icon } from './Icon.tsx';
import { Plate } from './Material.tsx';

export interface MiniOrbProps {
  /** 0..1 */
  fill: number;
  diameter?: number;
  hit?: boolean;
  isToday?: boolean;
  future?: boolean;
  delayMs?: number;
  children?: ReactNode;
}

export function MiniOrb({ fill, diameter = size.miniOrb, hit = false, isToday = false, future = false, delayMs = 0, children }: MiniOrbProps) {
  const reduceMotion = useReduceMotion();
  const target = Math.min(1, Math.max(0, fill));
  const [level] = useState(() => new Animated.Value(reduceMotion ? target : 0));

  useEffect(() => {
    if (reduceMotion) {
      level.setValue(target);
      return;
    }
    const rise = Animated.timing(level, { toValue: target, duration: duration.dayOrbFill, delay: delayMs, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    rise.start();
    return () => rise.stop();
  }, [target, reduceMotion, delayMs, level]);

  const translateY = level.interpolate({ inputRange: [0, 1], outputRange: [diameter, 0], extrapolate: 'clamp' });
  const box = { width: diameter, height: diameter, borderRadius: diameter / 2 };

  return (
    <View
      style={[
        styles.orb,
        box,
        {
          borderColor: isToday ? color.text : future ? color.borderStrong : 'transparent',
          borderStyle: future ? 'dashed' : 'solid',
          backgroundColor: future ? 'transparent' : color.track,
        },
      ]}
    >
      {!future ? <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]}>
          <Plate />
        </Animated.View> : null}
      {hit && !children ? <Icon name="star" tint={color.onPrimary} small /> : null}
      {children ? <View style={styles.center}>{children}</View> : null}
    </View>
  );
}

const styles = sheet(() => ({
  orb: { overflow: 'hidden', borderWidth: size.borderWidth, alignItems: 'center', justifyContent: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
}));
