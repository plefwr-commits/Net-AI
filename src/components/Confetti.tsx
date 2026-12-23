// A burst of confetti for the big moments (the protein win, a milestone, the
// Setup reveal). Pieces fly out, tumble and fall in the energy, protein and
// swap colors. Nothing at all with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { celebration, duration, opacity, radius, size } from '@/theme/tokens.ts';

const PIECES = 36;

/** A fixed, even spread (no randomness), so each burst looks the same and full. */
function piece(i: number) {
  const angle = (i / PIECES) * Math.PI * 2 + (i % 3) * 0.21;
  const reach = size.confettiSpread * (0.45 + ((i * 37) % 11) / 20);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.7 - size.confettiRise * (0.35 + ((i * 13) % 7) / 14),
    spin: `${(i % 2 === 0 ? 1 : -1) * (360 + ((i * 53) % 540))}deg`,
    color: celebration[i % celebration.length],
    round: i % 4 === 0,
    long: i % 3 === 0,
  };
}

const LAYOUT = Array.from({ length: PIECES }, (_, i) => piece(i));

export function Confetti({ play = true, delayMs = 0 }: { play?: boolean; delayMs?: number }) {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!play || reduceMotion) return;
    t.setValue(0);
    const burst = Animated.timing(t, { toValue: 1, duration: duration.confetti, delay: delayMs, easing: Easing.out(Easing.quad), useNativeDriver: true });
    burst.start();
    return () => burst.stop();
  }, [play, reduceMotion, delayMs, t]);

  if (!play || reduceMotion) return null;
  return (
    <View pointerEvents="none" style={styles.wrap}>
      {LAYOUT.map((p, i) => {
        const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] });
        // Up and out fast, then gravity pulls it down past where it started.
        const translateY = t.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, p.y, p.y + size.confettiRise] });
        const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.spin] });
        const fade = t.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [opacity.none, opacity.full, opacity.full, opacity.none] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              p.round ? styles.round : p.long ? styles.long : null,
              { backgroundColor: p.color, opacity: fade, transform: [{ translateX }, { translateY }, { rotate }] },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', width: size.confetti, height: size.confetti, borderRadius: radius.sm / 4 },
  round: { borderRadius: size.confetti },
  long: { height: size.confetti * 2 },
}));
