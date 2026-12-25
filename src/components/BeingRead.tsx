// A photo while it's read: gold corners close in around the plate and breathe, a
// band of light runs down it, and small glints come and go. With Reduce Motion
// only the corners are there, still.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { GLINT } from '@/art/lidArt.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, foodArt, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { loopOf } from './loopOf.ts';

interface Spot {
  /** Where, as a share of the width and the height. */
  x: number;
  y: number;
  scale: number;
}

/** Around the plate, not on top of each other, in the order they light up. */
const OVER_PHOTO: readonly Spot[] = [
  { x: 0.3, y: 0.3, scale: 1.3 },
  { x: 0.7, y: 0.56, scale: 1 },
  { x: 0.44, y: 0.7, scale: 0.8 },
  { x: 0.64, y: 0.24, scale: 1.1 },
  { x: 0.24, y: 0.54, scale: 0.9 },
  { x: 0.52, y: 0.44, scale: 1.2 },
];

function Glint({ spot, index, once }: { spot: Spot; index: number; once: boolean }) {
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const twinkle = Animated.sequence([
      Animated.delay(index * duration.glintStagger),
      Animated.timing(light, { toValue: 1, duration: duration.glintIn, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(light, { toValue: 0, duration: duration.glintOut, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay((OVER_PHOTO.length - 1 - index) * duration.glintStagger),
    ]);
    const run = once ? twinkle : Animated.loop(twinkle);
    run.start();
    return () => run.stop();
  }, [light, index, once]);
  return (
    <Animated.View
      style={[
        styles.glint,
        {
          left: `${spot.x * 100}%`,
          top: `${spot.y * 100}%`,
          opacity: light,
          transform: [{ scale: light.interpolate({ inputRange: [0, 1], outputRange: [0, spot.scale] }) }, { rotate: light.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '15deg'] }) }],
        },
      ]}
    >
      <Svg width={size.photoGlint} height={size.photoGlint} viewBox="0 0 24 24">
        <Path d={GLINT} fill={once ? foodArt.bright : color.bright} />
      </Svg>
    </Animated.View>
  );
}

/** Small glints that come and go, or twinkle `once`. Over whatever they're put in. */
export function Glints({ spots = OVER_PHOTO, once = false, testID }: { spots?: readonly Spot[]; once?: boolean; testID?: string }) {
  const reduceMotion = useReduceMotion();
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID={testID}>
      {spots.map((spot, i) => (
        <Glint key={i} spot={spot} index={i} once={once} />
      ))}
    </View>
  );
}

function Light({ height }: { height: number }) {
  const [run] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = loopOf(Animated.timing(run, { toValue: 1, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [run]);
  const top = run.interpolate({ inputRange: [0, 1], outputRange: [-size.photoScan, height] });
  return (
    <Animated.View testID="reading-light" style={[styles.light, { transform: [{ translateY: top }] }]}>
      <LinearGradient colors={gradient.shine} style={styles.fill} />
    </Animated.View>
  );
}

function Corners() {
  const reduceMotion = useReduceMotion();
  const [near] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      near.setValue(1);
      breath.setValue(0);
      return;
    }
    const half = (toValue: number) => Animated.timing(breath, { toValue, duration: duration.cornerBreath, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const breathe = Animated.loop(Animated.sequence([half(1), half(0)]));
    const close = Animated.spring(near, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true });
    close.start();
    breathe.start();
    return () => {
      close.stop();
      breathe.stop();
    };
  }, [near, breath, reduceMotion]);
  return (
    <Animated.View
      testID="reading-corners"
      style={[
        styles.corners,
        {
          opacity: near.interpolate({ inputRange: [0, 0.6], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }),
          transform: [{ scale: near.interpolate({ inputRange: [0, 1], outputRange: [1.2, 1] }) }, { scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }],
        },
      ]}
    >
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
    </Animated.View>
  );
}

export function BeingRead({ height }: { height: number }) {
  const reduceMotion = useReduceMotion();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {reduceMotion ? null : <Light height={height} />}
      <Glints testID="reading-glints" />
      <Corners />
    </View>
  );
}

const styles = sheet(() => ({
  fill: { flex: 1 },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: size.photoScan },
  glint: { position: 'absolute', marginLeft: -size.photoGlint / 2, marginTop: -size.photoGlint / 2 },
  corners: { position: 'absolute', left: spacing.xl, right: spacing.xl, top: spacing.xl, bottom: spacing.xl },
  corner: { position: 'absolute', width: size.readCorner, height: size.readCorner, borderColor: color.gold },
  topLeft: { left: 0, top: 0, borderLeftWidth: size.readLine, borderTopWidth: size.readLine, borderTopLeftRadius: radius.md },
  topRight: { right: 0, top: 0, borderRightWidth: size.readLine, borderTopWidth: size.readLine, borderTopRightRadius: radius.md },
  bottomLeft: { left: 0, bottom: 0, borderLeftWidth: size.readLine, borderBottomWidth: size.readLine, borderBottomLeftRadius: radius.md },
  bottomRight: { right: 0, bottom: 0, borderRightWidth: size.readLine, borderBottomWidth: size.readLine, borderBottomRightRadius: radius.md },
}));
