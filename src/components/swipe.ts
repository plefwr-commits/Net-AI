// A row that swipes left to show actions behind it (meals and workouts).

import { Animated, PanResponder } from 'react-native';

import { duration, size } from '@/theme/tokens.ts';

/** The row's swipe: its offset, the gesture, and a snap open or shut. */
export function createSwipe(actionsWidth: number) {
  const translate = new Animated.Value(0);
  let isOpen = false;
  const snap = (open: boolean) => {
    isOpen = open;
    Animated.timing(translate, { toValue: open ? -actionsWidth : 0, duration: duration.swipeSnap, useNativeDriver: true }).start();
  };
  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > size.swipeStartSlop && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderMove: (_e, g) => {
      const base = isOpen ? -actionsWidth : 0;
      translate.setValue(Math.min(0, Math.max(-actionsWidth, base + g.dx)));
    },
    onPanResponderRelease: (_e, g) => {
      const base = isOpen ? -actionsWidth : 0;
      snap(base + g.dx < -size.swipeOpenThreshold);
    },
    onPanResponderTerminate: () => snap(isOpen),
  });
  return { translate, responder, snap };
}
