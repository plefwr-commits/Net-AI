// Fades children in after a delay (parts that appear in sequence). With Reduce
// Motion on, they are simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, opacity } from '@/theme/tokens.ts';

export function FadeIn({ delayMs = 0, children, style }: { delayMs?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReduceMotion();
  const [value] = useState(() => new Animated.Value(reduceMotion ? opacity.full : opacity.none));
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
  return <Animated.View style={[style, { opacity: value }]}>{children}</Animated.View>;
}
