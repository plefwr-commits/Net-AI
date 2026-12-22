// A milestone's medal: a struck gold coin on a ribbon, with a beaded edge, a
// marble face and a laurel around what it's for. It pops in, then a band of
// light sweeps across it. Still with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, medal, opacity, radius, size } from '@/theme/tokens.ts';

import { Icon, type IconName } from './Icon.tsx';
import { Plate } from './Material.tsx';

const C = size.badge / 2;
const EDGE = C - medal.beadInset;
const LEAVES = 6;

/** One leaf of the laurel: a pointed oval lying along the wreath, tipped a little outward. `side` is -1 left, 1 right. */
function leaf(i: number, side: -1 | 1): string {
  const at = ((medal.leafFrom + (medal.leafTo - medal.leafFrom) * (i / (LEAVES - 1))) * Math.PI) / 180;
  const x = C + side * medal.wreath * Math.sin(at);
  const y = C + medal.wreath * Math.cos(at);
  // The wreath's own direction here (upward), turned out by the tilt.
  const turn = at + (medal.leafTilt * Math.PI) / 180;
  const ux = side * Math.cos(turn);
  const uy = -Math.sin(turn);
  const tipX = x + ux * medal.leafLength;
  const tipY = y + uy * medal.leafLength;
  const midX = (x + tipX) / 2;
  const midY = (y + tipY) / 2;
  const nx = -uy * medal.leafWidth;
  const ny = ux * medal.leafWidth;
  const p = (n: number) => Math.round(n * 100) / 100;
  return `M${p(x)} ${p(y)}Q${p(midX + nx)} ${p(midY + ny)} ${p(tipX)} ${p(tipY)}Q${p(midX - nx)} ${p(midY - ny)} ${p(x)} ${p(y)}Z`;
}

const LAUREL = Array.from({ length: LEAVES }, (_, i) => leaf(i, -1) + leaf(i, 1)).join('');

/** The ribbon's two tails, notched, crossing behind the coin. */
function tail(side: -1 | 1): string {
  const top = C;
  const bottom = size.badge + medal.ribbonDrop;
  const inner = C + side * medal.ribbonGap;
  const outer = inner + side * medal.ribbonWidth;
  const lean = side * medal.ribbonLean;
  return `M${inner} ${top}L${outer} ${top}L${outer + lean} ${bottom}L${(inner + outer) / 2 + lean} ${bottom - medal.ribbonNotch}L${inner + lean} ${bottom}Z`;
}

export function Badge({ icon }: { icon: IconName }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [shine] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const show = Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
      Animated.loop(Animated.timing(shine, { toValue: 1, duration: duration.shine, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), { iterations: 2 }),
    ]);
    show.start();
    return () => show.stop();
  }, [reduceMotion, pop, shine]);

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const rotate = pop.interpolate({ inputRange: [0, 1], outputRange: ['-20deg', '0deg'] });
  const sweep = shine.interpolate({ inputRange: [0, 1], outputRange: [-size.badge, size.badge] });

  return (
    <Animated.View style={[styles.wrap, { opacity: pop, transform: [{ scale }, { rotate }] }]} testID="medal">
      <Svg style={StyleSheet.absoluteFill} width={size.badge} height={size.badge + medal.ribbonDrop}>
        <Path d={tail(-1)} fill={medal.ribbon} stroke={medal.line} strokeWidth={size.hairline} strokeLinejoin="round" />
        <Path d={tail(1)} fill={medal.ribbonLight} stroke={medal.line} strokeWidth={size.hairline} strokeLinejoin="round" />
      </Svg>
      <View style={styles.lift}>
        <View style={styles.coin}>
          <Plate />
          <View style={styles.face}>
            <Plate material="marble" cut={1} />
          </View>
          <Svg style={StyleSheet.absoluteFill} width={size.badge} height={size.badge}>
            <Circle cx={C} cy={C} r={C - size.hairline} fill="none" stroke={medal.line} strokeWidth={size.borderWidth} />
            <Circle cx={C} cy={C} r={EDGE} fill="none" stroke={medal.line} strokeWidth={medal.bead} strokeLinecap="round" strokeDasharray={[0.01, (2 * Math.PI * EDGE) / medal.beads]} />
            <Circle cx={C} cy={C} r={size.badgeFace / 2} fill="none" stroke={medal.line} strokeWidth={size.borderWidth} />
            <Path d={LAUREL} fill={medal.leaf} stroke={medal.line} strokeWidth={size.hairline} strokeLinejoin="round" />
          </Svg>
          <Icon name={icon} tint={color.onPrimary} big />
          {reduceMotion ? null : (
            <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: sweep }, { rotate: '20deg' }] }]}>
              <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: size.badge, height: size.badge + medal.ribbonDrop },
  lift: {
    borderRadius: radius.pill,
    shadowColor: medal.shadow,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: size.glowBlur / 4 },
  },
  coin: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  face: { position: 'absolute', width: size.badgeFace, height: size.badgeFace, borderRadius: radius.pill, overflow: 'hidden' },
  shine: { position: 'absolute', top: -size.badge / 2, width: size.badge / 3, height: size.badge * 2 },
});
