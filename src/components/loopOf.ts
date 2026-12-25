// An animation that runs again and again. On a phone the phone itself repeats
// it, so it stays smooth. In a browser there's no such thing, and an
// `Animated.loop` around a single animation that asks for it plays once and
// stops; inside a sequence it repeats like it should.

import { Animated, Platform } from 'react-native';

export function loopOf(animation: Animated.CompositeAnimation, config: { iterations: number } = { iterations: -1 }): Animated.CompositeAnimation {
  return Animated.loop(Platform.OS === 'web' ? Animated.sequence([animation]) : animation, config);
}
