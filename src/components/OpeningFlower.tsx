// A flower that opens: the one to breathe with, and the day's flower on the
// check-in. Rings of petals; each ring grows and turns a little as `open` goes from
// 0 (a bud) to 1 (in full bloom), the outer petals the most. It's a picture only:
// the words beside it are what a screen reader says.

import { memo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { type OpeningArt, PEONY, PEONY_REACH, ringPetals } from '@/art/flowers.ts';
import { flower, size } from '@/theme/tokens.ts';

/** Room for the line around the outer petals. */
const HALF = PEONY_REACH + 2;
const VIEW = `${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`;
/** How small each ring is as a bud, and how far it turns as it opens (degrees). */
const BUD = [0.42, 0.5, 0.62, 0.8] as const;
const TURN = [26, -20, 14, -8] as const;

export const OpeningFlower = memo(function OpeningFlower({ open, side = size.flowerBig, art = PEONY, lineWidth = flower.lineWidth }: { open: Animated.Value; side?: number; art?: OpeningArt; lineWidth?: number }) {
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: side, height: side }}>
      {art.rings.map((ring, i) => (
        <Animated.View
          key={i}
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { scale: open.interpolate({ inputRange: [0, 1], outputRange: [BUD[i], 1] }) },
                { rotate: open.interpolate({ inputRange: [0, 1], outputRange: [`${-TURN[i]}deg`, '0deg'] }) },
              ],
            },
          ]}
        >
          <Svg width={side} height={side} viewBox={VIEW}>
            {ringPetals(ring, { x: 0, y: 0, scale: 1, turn: 0 }).map((d) => (
              <Path key={d} d={d} fill={flower[ring.paint]} stroke={flower.line} strokeWidth={lineWidth} strokeLinejoin="round" />
            ))}
            {i === art.rings.length - 1
              ? art.eye.map(({ d, paint }) => <Path key={d} d={d} fill={flower[paint]} stroke={paint === 'eye' ? flower.line : 'none'} strokeWidth={lineWidth} />)
              : null}
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
});
