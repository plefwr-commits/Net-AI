// The gift box, closed (art/giftArt.ts). A gift that's ready rocks a little every
// few seconds until it's opened. Still with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { GIFT_BOX, GIFT_LID } from '@/art/giftArt.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, size } from '@/theme/tokens.ts';

import { Drawing } from './FoodArt.tsx';

/** One wiggle: side to side a few times, then still. */
export function rocks(value: Animated.Value, ms: number, times = 4) {
  const to = (toValue: number) => Animated.timing(value, { toValue, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
  return Animated.sequence([...Array.from({ length: times }, (_, i) => to(i % 2 === 0 ? 1 : -1)), to(0)]);
}

export const rockAngle = (value: Animated.Value, deg: number) => value.interpolate({ inputRange: [-1, 1], outputRange: [`-${deg}deg`, `${deg}deg`] });

export function GiftBox({ width = size.giftBox, ready = false }: { width?: number; ready?: boolean }) {
  const reduceMotion = useReduceMotion();
  const [rock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!ready || reduceMotion) {
      rock.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([Animated.delay(duration.giftWait), rocks(rock, duration.giftRock), Animated.delay(duration.giftRest)]));
    loop.start();
    return () => loop.stop();
  }, [ready, reduceMotion, rock]);
  return (
    <Animated.View
      testID={ready ? 'gift-box-ready' : 'gift-box'}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width, height: width, transformOrigin: 'bottom', transform: [{ rotate: rockAngle(rock, size.giftRock) }] }}
    >
      <Drawing shapes={GIFT_BOX} width={width} />
      <View style={StyleSheet.absoluteFill}>
        <Drawing shapes={GIFT_LID} width={width} />
      </View>
    </Animated.View>
  );
}
