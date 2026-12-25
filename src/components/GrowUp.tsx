// Something that grows up from its foot (a bar in a chart), one after another when
// given a delay. With Reduce Motion it's simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration } from '@/theme/tokens.ts';

export function GrowUp({ delayMs = 0, style, children }: { delayMs?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      grow.setValue(1);
      return;
    }
    const up = Animated.timing(grow, { toValue: 1, duration: duration.barGrow, delay: delayMs, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    up.start();
    return () => up.stop();
  }, [reduceMotion, delayMs, grow]);
  return <Animated.View style={[style, { transformOrigin: 'bottom', transform: [{ scaleY: grow }] }]}>{children}</Animated.View>;
}
