// Fades children in after a delay (parts that appear in sequence); with `rise`
// they come up a little as they do. With Reduce Motion on, they are simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, opacity, spacing } from '@/theme/tokens.ts';

export function FadeIn({ delayMs = 0, rise = false, slow = false, children, style }: { delayMs?: number; rise?: boolean; slow?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReduceMotion();
  const [value] = useState(() => new Animated.Value(reduceMotion ? opacity.full : opacity.none));
  useEffect(() => {
    if (reduceMotion) {
      value.setValue(opacity.full);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: opacity.full,
      duration: slow ? duration.slow : duration.normal,
      delay: delayMs,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, delayMs, slow, value]);
  const up = rise ? [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [spacing.md, spacing.none] }) }] : [];
  return <Animated.View style={[style, { opacity: value, transform: up }]}>{children}</Animated.View>;
}
