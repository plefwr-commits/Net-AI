// A quick swell and settle each time `beat` changes (every log on Home).

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration } from '@/theme/tokens.ts';

const SWELL = 1.05;

export function Pulse({ beat, children }: { beat: number; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduceMotion) return;
    const pop = Animated.sequence([
      Animated.timing(scale, { toValue: SWELL, duration: duration.pop / 3, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
    ]);
    pop.start();
    return () => pop.stop();
  }, [beat, reduceMotion, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
