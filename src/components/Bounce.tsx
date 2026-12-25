// A quick bounce for the thing that was just tapped, each time `on` turns true.
// Nothing with Reduce Motion.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration } from '@/theme/tokens.ts';

export function Bounce({ on, to, children }: { on: boolean; to: number; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!on || reduceMotion) return;
    const jump = Animated.sequence([
      Animated.timing(scale, { toValue: to, duration: duration.pressIn, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
    ]);
    jump.start();
    return () => {
      jump.stop();
      scale.setValue(1);
    };
  }, [on, to, reduceMotion, scale]);
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>;
}
