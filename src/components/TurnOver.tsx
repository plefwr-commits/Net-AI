// One card with more than two sides: each time `side` changes it turns over, and
// the new side is on it once it's edge-on. With Reduce Motion the new side is
// simply there. It stays as tall as its tallest side so far, so a button under it
// doesn't move away from the thumb. (TurnCard is the other one: a card that lies face down.)

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { duration, size } from '@/theme/tokens.ts';

export function TurnOver<Side extends string | number>({ side, style, children }: { side: Side; style?: StyleProp<ViewStyle>; children: (side: Side) => ReactNode }) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(side);
  // 0 faces you, 1 is a quarter turn away, and -1 the same from the other side.
  const [turn] = useState(() => new Animated.Value(0));
  const edgeOn = useRef(false);
  const [tallest, setTallest] = useState(0);

  // Nothing to turn with Reduce Motion: the new side is simply up.
  if (reduceMotion && shown !== side) setShown(side);

  useEffect(() => {
    if (reduceMotion) {
      turn.setValue(0);
      return;
    }
    if (shown !== side) {
      Animated.timing(turn, { toValue: 1, duration: duration.flipHalf, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
      // By the clock, not by the animation's own word: the new side always gets there.
      const half = setTimeout(() => {
        edgeOn.current = true;
        playHaptic('cardFlip');
        setShown(side);
      }, duration.flipHalf);
      return () => clearTimeout(half);
    }
    if (!edgeOn.current) return;
    edgeOn.current = false;
    turn.setValue(-1);
    Animated.timing(turn, { toValue: 0, duration: duration.flipHalf * 2, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [side, shown, reduceMotion, turn]);

  return (
    <Animated.View
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTallest((so_far) => Math.max(so_far, height));
      }}
      style={[
        style,
        { minHeight: tallest },
        {
          transform: [
            { perspective: size.flipPerspective },
            { rotateY: turn.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-90deg', '0deg', '90deg'] }) },
            { scale: turn.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.94, 1, 0.94] }) },
          ],
        },
      ]}
    >
      {children(reduceMotion ? side : shown)}
    </Animated.View>
  );
}
