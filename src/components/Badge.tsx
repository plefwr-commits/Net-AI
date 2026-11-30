// A milestone badge: a glowing gradient medal that pops in, with a band of
// light sweeping across it. Still with Reduce Motion.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, opacity, radius, size } from '@/theme/tokens.ts';

import { Icon, type IconName } from './Icon.tsx';

export function Badge({ icon, colors = gradient.energy }: { icon: IconName; colors?: readonly [string, string] }) {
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
    <Animated.View style={[styles.glow, { shadowColor: colors[1], opacity: pop, transform: [{ scale }, { rotate }] }]}>
      <View style={styles.medal}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.inner}>
          <Icon name={icon} tint={color.onPrimary} big />
        </View>
        {reduceMotion ? null : (
          <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: sweep }, { rotate: '20deg' }] }]}>
            <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    borderRadius: radius.pill,
    shadowOpacity: opacity.full,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
    elevation: size.glowBlur / 2,
  },
  medal: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: size.badgeIcon * 1.5,
    height: size.badgeIcon * 1.5,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth * 2,
    borderColor: color.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shine: { position: 'absolute', top: -size.badge / 2, width: size.badge / 3, height: size.badge * 2 },
});
