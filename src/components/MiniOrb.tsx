// A small glass orb that fills with liquid from the bottom: one per day on
// Home, and big in the day sheet. Full days glow gold with a star; today wears
// a bright outline; days still to come are hollow. The fill rises on first
// show (instant with Reduce Motion).

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, opacity, radius, size } from '@/theme/tokens.ts';

import { Icon } from './Icon.tsx';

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
    <View style={[box, hit ? styles.glow : null]}>
      <View
        style={[
          styles.orb,
          box,
          {
            borderColor: isToday ? color.text : hit ? color.gold : color.border,
            borderStyle: future ? 'dashed' : 'solid',
            backgroundColor: future ? 'transparent' : color.ringTrack,
          },
        ]}
      >
        {!future ? (
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]}>
            <LinearGradient colors={hit ? gradient.flame : gradient.protein} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
            <View style={styles.surface} />
          </Animated.View>
        ) : null}
        <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.shine]} />
        {hit && !children ? <Icon name="star" tint={color.onPrimary} /> : null}
        {children ? <View style={styles.center}>{children}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { overflow: 'hidden', borderWidth: size.borderWidth, alignItems: 'center', justifyContent: 'center' },
  surface: { height: size.borderWidth, backgroundColor: color.gold, opacity: opacity.muted },
  shine: { opacity: opacity.soft, borderRadius: radius.pill },
  glow: { shadowColor: color.gold, shadowOpacity: opacity.muted, shadowRadius: size.glowBlur / 2, shadowOffset: { width: 0, height: 0 } },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
