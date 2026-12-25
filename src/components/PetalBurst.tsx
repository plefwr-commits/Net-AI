// Petals let go as the day's flower opens: they fly out a little way, turn and
// drift down. Softer than confetti, for something that happens every day. Nothing
// at all with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { OpeningArt } from '@/art/flowers.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, flower, opacity, radius, size } from '@/theme/tokens.ts';

const PETALS = 14;

/** A fixed, even spread (no randomness), a little further to one side, where the card has room. */
const LAYOUT = Array.from({ length: PETALS }, (_, i) => {
  const angle = (i / PETALS) * Math.PI * 2 + (i % 3) * 0.3;
  const reach = size.petalReach * (0.55 + ((i * 5) % 7) / 14);
  return { x: Math.cos(angle) * reach * (Math.cos(angle) > 0 ? 1.5 : 0.7), y: Math.sin(angle) * reach * 0.6, spin: `${(i % 2 === 0 ? 1 : -1) * (120 + ((i * 47) % 200))}deg`, big: i % 3 === 0 };
});

export function PetalBurst({ art, delayMs = 0, toLeft = false }: { art: OpeningArt; delayMs?: number; toLeft?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    t.setValue(0);
    const drift = Animated.timing(t, { toValue: 1, duration: duration.petalDrift, delay: delayMs, easing: Easing.out(Easing.quad), useNativeDriver: true });
    drift.start();
    return () => drift.stop();
  }, [reduceMotion, delayMs, t]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={styles.wrap} testID="petal-burst">
      {LAYOUT.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.petal,
            p.big ? styles.big : null,
            {
              backgroundColor: flower[art.rings[i % art.rings.length].paint],
              opacity: t.interpolate({ inputRange: [0, 0.06, 0.6, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, toLeft ? -p.x : p.x] }) },
                { translateY: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.y, p.y + size.petalFall] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.spin] }) },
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
  // Round on two corners and pointed on the other two.
  petal: { position: 'absolute', width: size.petal, height: size.petal, borderTopLeftRadius: radius.pill, borderBottomRightRadius: radius.pill, borderWidth: size.hairline, borderColor: flower.line },
  big: { width: size.petal * 1.4, height: size.petal * 1.4 },
}));
