// Women part 2: the flower to breathe with. A peony in four rings of petals; each
// ring grows and turns a little as `open` goes from 0 (a bud) to 1 (in full
// bloom), the outer petals the most. It's a picture only: the words beside it are
// what a screen reader says.

import { memo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { PEONY_EYE, PEONY_REACH, PEONY_RINGS, ringPetals } from '@/art/flowers.ts';
import { flower, size } from '@/theme/tokens.ts';

/** Room for the line around the outer petals. */
const HALF = PEONY_REACH + 2;
const VIEW = `${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`;
const RINGS = PEONY_RINGS.map((ring) => ringPetals(ring, { x: 0, y: 0, scale: 1, turn: 0 }));
const PAINT = ['outer', 'middle', 'inner', 'heart'] as const;
/** How small each ring is as a bud, and how far it turns as it opens (degrees). */
const BUD = [0.42, 0.5, 0.62, 0.8] as const;
const TURN = [26, -20, 14, -8] as const;

export const OpeningFlower = memo(function OpeningFlower({ open, side = size.flowerBig }: { open: Animated.Value; side?: number }) {
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: side, height: side }}>
      {RINGS.map((petals, i) => (
        <Animated.View
          key={PAINT[i]}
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
            {petals.map((d) => (
              <Path key={d} d={d} fill={flower[PAINT[i]]} stroke={flower.line} strokeWidth={flower.lineWidth} strokeLinejoin="round" />
            ))}
            {i === RINGS.length - 1 ? <Circle cx={0} cy={0} r={PEONY_EYE} fill={flower.eye} stroke={flower.line} strokeWidth={flower.lineWidth} /> : null}
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
});
