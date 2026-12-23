// The orb fills from the bottom toward the max (or target). Over the max it is
// simply full, and still stone: there is no other tone. Each log can play a
// ripple. With Reduce Motion on, it jumps to its final state.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size } from '@/theme/tokens.ts';

export interface OrbProps {
  /** 0..1 */
  fill: number;
  diameter?: number;
  /** Change this number to play one ripple (every log). */
  rippleKey?: number;
  /** Start empty and fill to `fill` (the Setup reveal). */
  fillFromEmpty?: boolean;
  fillDurationMs?: number;
  fillDelayMs?: number;
  children?: ReactNode;
  testID?: string;
}

export function Orb({
  fill,
  diameter = size.orb,
  rippleKey,
  fillFromEmpty = false,
  fillDurationMs = duration.orbFill,
  fillDelayMs = 0,
  children,
  testID,
}: OrbProps) {
  const reduceMotion = useReduceMotion();
  const target = Math.min(Math.max(fill, 0), 1);
  const [level] = useState(() => new Animated.Value(fillFromEmpty && !reduceMotion ? 0 : target));
  const [ripple] = useState(() => new Animated.Value(0));
  const firstRipple = useRef(true);

  useEffect(() => {
    if (reduceMotion) {
      level.setValue(target);
      return;
    }
    const animation = Animated.timing(level, {
      toValue: target,
      duration: fillDurationMs,
      delay: fillDelayMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [target, reduceMotion, fillDurationMs, fillDelayMs, level]);

  useEffect(() => {
    if (rippleKey === undefined) return;
    if (firstRipple.current) {
      firstRipple.current = false;
      return;
    }
    if (reduceMotion) return;
    ripple.setValue(0);
    const animation = Animated.timing(ripple, {
      toValue: 1,
      duration: duration.orbRipple,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [rippleKey, reduceMotion, ripple]);

  const translateY = level.interpolate({ inputRange: [0, 1], outputRange: [diameter, 0], extrapolate: 'clamp' });
  // The level line fades out as the orb reaches full, so a full orb is clean.
  const edgeOpacity = level.interpolate({
    inputRange: [0, 0.96, 1],
    outputRange: [opacity.full, opacity.full, opacity.none],
    extrapolate: 'clamp',
  });
  const rippleScale = ripple.interpolate({ inputRange: [0, 1], outputRange: [1, size.orbRippleScale] });
  const rippleOpacity = ripple.interpolate({ inputRange: [0, 1], outputRange: [opacity.soft, opacity.none] });
  const box = { width: diameter, height: diameter };

  return (
    <View style={[styles.wrap, box]} testID={testID} accessibilityRole="image">
      <Animated.View
        pointerEvents="none"
        style={[styles.ripple, box, { opacity: rippleOpacity, transform: [{ scale: rippleScale }] }]}
      />
      <View style={[styles.orb, box]}>
        <Animated.View style={[styles.fill, box, { transform: [{ translateY }] }]}>
          <Animated.View style={[styles.edge, { opacity: edgeOpacity }]} />
        </Animated.View>
        <View style={styles.content}>{children}</View>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  orb: {
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: color.orbTrack,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', left: 0, top: 0, backgroundColor: color.orbFillSoft },
  edge: { height: size.borderWidth, backgroundColor: color.orbEdge },
  content: { alignItems: 'center', justifyContent: 'center' },
  ripple: {
    position: 'absolute',
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
  },
}));
