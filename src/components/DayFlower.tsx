// The flower of the day (core/dayFlower.ts). It goes to however open it's told to
// be: a little more with each answer. Once the check-in is done it grows out of its
// bud into full bloom and lets a few petals go. On a hard day it opens slowly and
// quietly, with no petals flying. Still, with Reduce Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { flowerOf } from '@core/dayFlower.ts';
import type { LocalDate } from '@core/types.ts';

import { DAY_BLOOMS } from '@/art/flowers.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { duration, flower, flowerOpen, size } from '@/theme/tokens.ts';

import { OpeningFlower } from './OpeningFlower.tsx';
import { PetalBurst } from './PetalBurst.tsx';

/** `bloom`: it's opening all the way, right now, from the bud it was. */
export function DayFlower({ date, open, bloom = null, side = size.dayFlower }: { date: LocalDate; open: number; bloom?: 'party' | 'soft' | null; side?: number }) {
  const reduceMotion = useReduceMotion();
  const [value] = useState(() => new Animated.Value(reduceMotion || bloom === null ? open : flowerOpen.bud));
  const art = DAY_BLOOMS[flowerOf(date)];
  useEffect(() => {
    if (reduceMotion) {
      value.setValue(open);
      return;
    }
    const opening =
      bloom === 'party'
        ? Animated.spring(value, { toValue: open, friction: 4.5, tension: 20, useNativeDriver: true })
        : Animated.timing(value, { toValue: open, duration: bloom === 'soft' ? duration.dayBloomSoft : duration.flowerStep, easing: bloom === 'soft' ? Easing.inOut(Easing.sin) : Easing.out(Easing.back(2)), useNativeDriver: true });
    opening.start();
    return () => opening.stop();
  }, [reduceMotion, bloom, open, value]);
  return (
    <View testID="day-flower">
      {bloom === 'party' ? <PetalBurst art={art} delayMs={duration.petalsAfter} /> : null}
      <Animated.View style={bloom ? { transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [size.dayFlowerAsk / side, 1] }) }] } : null}>
        <OpeningFlower open={value} side={side} art={art} lineWidth={side < size.dayFlower ? flower.smallWidth : flower.lineWidth} />
      </Animated.View>
    </View>
  );
}
