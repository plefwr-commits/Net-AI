// Something put away: it slides off to the side, and what's under it moves up
// into its place. Whoever uses it takes it off the page after `duration.slideAway`
// and `duration.closeUp` (and `delayMs`, when several go one after another).
// `gap` is the space its parent keeps between things: that closes up too.
// Nothing with Reduce Motion.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { duration, opacity, size } from '@/theme/tokens.ts';

export function SlideAway({ away, gap = 0, delayMs = 0, children }: { away: boolean; gap?: number; delayMs?: number; children: ReactNode }) {
  const [slide] = useState(() => new Animated.Value(0));
  const [height] = useState(() => new Animated.Value(0));
  const [tuck] = useState(() => new Animated.Value(0));
  const tall = useRef(0);
  useEffect(() => {
    if (!away) return;
    height.setValue(tall.current);
    const go = Animated.sequence([
      Animated.timing(slide, { toValue: 1, duration: duration.slideAway, delay: delayMs, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(height, { toValue: 0, duration: duration.closeUp, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(tuck, { toValue: -gap, duration: duration.closeUp, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      ]),
    ]);
    go.start();
    return () => go.stop();
  }, [away, gap, delayMs, slide, height, tuck]);
  return (
    <Animated.View
      onLayout={(e) => {
        if (!away) tall.current = e.nativeEvent.layout.height;
      }}
      style={away ? { height, marginBottom: tuck } : null}
      pointerEvents={away ? 'none' : 'auto'}
    >
      <Animated.View
        style={{
          opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [opacity.full, opacity.none] }),
          transform: [
            { translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, size.slideAway] }) },
            { rotate: slide.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${size.slideTilt}deg`] }) },
          ],
        }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}
