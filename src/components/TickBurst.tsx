// The burst around something as it's ticked off: a gold ring goes out and a few
// specks fly from it. Put it behind the tick. Nothing with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { celebration, color, duration, opacity, radius, size } from '@/theme/tokens.ts';

const SPECKS = 8;

/** Evenly around, every other one a little nearer. */
const LAYOUT = Array.from({ length: SPECKS }, (_, i) => {
  const angle = (i / SPECKS) * Math.PI * 2 + 0.3;
  const reach = size.tickReach * (i % 2 === 0 ? 1 : 0.78);
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
});

export function TickBurst({ delayMs = 0 }: { delayMs?: number }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const burst = Animated.timing(t, { toValue: 1, duration: duration.tickBurst, delay: delayMs, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    burst.start();
    return () => burst.stop();
  }, [reduceMotion, delayMs, t]);
  if (reduceMotion) return null;
  const fade = t.interpolate({ inputRange: [0, 0.05, 0.5, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] });
  return (
    <View pointerEvents="none" style={styles.wrap} testID="tick-burst">
      <Animated.View style={[styles.ring, { opacity: fade, transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.5] }) }] }]} />
      {LAYOUT.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.speck,
            {
              backgroundColor: celebration[i % celebration.length],
              opacity: fade,
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [p.x * 0.4, p.x] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [p.y * 0.4, p.y] }) },
                { scale: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1, 0.2] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: size.tickRing, height: size.tickRing, borderRadius: radius.pill, borderWidth: size.borderWidth, borderColor: color.gold },
  speck: { position: 'absolute', width: size.tickSpeck, height: size.tickSpeck, borderRadius: radius.pill },
}));
