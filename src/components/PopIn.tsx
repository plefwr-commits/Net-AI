// Pops its children in with a small bounce, one after another when given a delay.
// `soft` only fades them in, for a day that isn't a party. With Reduce Motion on,
// they are simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, opacity } from '@/theme/tokens.ts';

const FROM = 0.6;

export function PopIn({ delayMs = 0, soft = false, style, children }: { delayMs?: number; soft?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    const arrive = soft
      ? Animated.timing(pop, { toValue: 1, duration: duration.slow, delay: delayMs, useNativeDriver: true })
      : Animated.spring(pop, { toValue: 1, friction: 6, tension: 90, delay: delayMs, useNativeDriver: true });
    arrive.start();
    return () => arrive.stop();
  }, [reduceMotion, soft, delayMs, pop]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: pop.interpolate({ inputRange: [0, 0.5], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }),
          transform: soft ? [] : [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [FROM, 1] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
