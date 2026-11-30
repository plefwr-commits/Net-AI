// Fades children in after a delay (parts that appear in sequence). With Reduce
// Motion on, they are simply there.

import { type ReactNode, useEffect, useRef } from 'react';
import { Animated } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, opacity } from '@/theme/tokens.ts';

export function FadeIn({ delayMs = 0, children }: { delayMs?: number; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const value = useRef(new Animated.Value(opacity.none)).current;
  useEffect(() => {
    if (reduceMotion) {
      value.setValue(opacity.full);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: opacity.full,
      duration: duration.normal,
      delay: delayMs,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, delayMs, value]);
  return <Animated.View style={{ opacity: value }}>{children}</Animated.View>;
}
