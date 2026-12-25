// The gold lid over a dish (art/lidArt.ts). It hops and rattles while a dish is
// being picked, then lifts off the plate with a few glints. The dish is under it
// all along, so nothing moves when it goes. Never shown with Reduce Motion: the
// dish is simply there.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { GLINT, LID, LID_PLATE } from '@/art/lidArt.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, foodArt, opacity, size } from '@/theme/tokens.ts';

import { Drawing } from './FoodArt.tsx';

const GLINTS = 7;
/** Up and out in a fan over the plate. */
const FAN = Array.from({ length: GLINTS }, (_, i) => {
  const angle = Math.PI * (1.08 + (0.84 * i) / (GLINTS - 1));
  const reach = size.lidGlintReach * (i % 2 === 0 ? 1 : 0.72);
  return { x: Math.cos(angle) * reach * 1.3, y: Math.sin(angle) * reach * 0.62, scale: i % 2 === 0 ? 1 : 0.65 };
});

/** `hop`: the dish going by right now (each one is a hop), or null once it's decided and the lid can lift. `tile` is what the dish sits on, `round` its corners. */
export function Lid({ hop, tile, round }: { hop: number | null; tile: string; round: number }) {
  const [jump] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (hop === null) {
      const off = Animated.timing(lift, { toValue: 1, duration: duration.lidLift, easing: Easing.bezier(0.2, 0, 0.2, 1), useNativeDriver: true });
      off.start(({ finished }) => {
        if (finished) setGone(true);
      });
      return () => off.stop();
    }
    jump.setValue(0);
    const up = Animated.timing(jump, { toValue: 1, duration: duration.dinnerTurn, easing: Easing.linear, useNativeDriver: true });
    up.start();
    return () => up.stop();
  }, [hop, jump, lift]);

  if (gone) return null;
  const side = hop !== null && hop % 2 === 1 ? -1 : 1;
  return (
    <View pointerEvents="none" style={[styles.stage, { borderRadius: round }]} testID="lid" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: tile, opacity: lift.interpolate({ inputRange: [0, 0.18, 0.5], outputRange: [opacity.full, opacity.full, opacity.none], extrapolate: 'clamp' }) }]} />
      <Animated.View style={[styles.lid, { opacity: lift.interpolate({ inputRange: [0, 0.18, 0.5], outputRange: [opacity.full, opacity.full, opacity.none], extrapolate: 'clamp' }) }]}>
        <Drawing shapes={LID_PLATE} width={size.lid} lineWidth={foodArt.fineWidth} />
      </Animated.View>
      {FAN.map((g, i) => (
        <Animated.View
          key={i}
          style={[
            styles.lid,
            {
              opacity: lift.interpolate({ inputRange: [0, 0.25, 0.4, 0.8, 1], outputRange: [opacity.none, opacity.none, opacity.full, opacity.full, opacity.none] }),
              transform: [
                { translateX: lift.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, g.x * 0.3, g.x] }) },
                { translateY: lift.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, g.y * 0.3, g.y] }) },
                { scale: lift.interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [0, 0, g.scale, g.scale * 0.4] }) },
              ],
            },
          ]}
        >
          <Svg width={size.lidGlint} height={size.lidGlint} viewBox="0 0 24 24">
            <Path d={GLINT} fill={foodArt.bright} />
          </Svg>
        </Animated.View>
      ))}
      <Animated.View
        style={[
          styles.lid,
          {
            transform: [
              {
                translateY: Animated.add(
                  jump.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, -size.lidHop, 0] }),
                  lift.interpolate({ inputRange: [0, 0.16, 1], outputRange: [0, size.lidHop / 3, -size.dinnerPanel * 1.1] }),
                ),
              },
              { rotate: jump.interpolate({ inputRange: [0, 0.45, 1], outputRange: ['0deg', `${side * size.lidRock}deg`, '0deg'] }) },
              { rotate: lift.interpolate({ inputRange: [0, 0.16, 1], outputRange: ['0deg', '0deg', `${size.lidTip}deg`] }) },
            ],
          },
        ]}
      >
        <Drawing shapes={LID} width={size.lid} lineWidth={foodArt.fineWidth} />
      </Animated.View>
    </View>
  );
}

const styles = sheet(() => ({
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  lid: { position: 'absolute' },
}));
