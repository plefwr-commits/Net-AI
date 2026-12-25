// The bowl at the top of Chef mode. Each ingredient ticked drops in and lands with
// a bounce, and the bowl gives a little under it. With everything in, it jumps and
// glints. What was there already is simply in it, and so is everything with Reduce
// Motion. Only a drawing: the list under it is what says what's ready.

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { BOWL_BACK, BOWL_FRONT, FILLER } from '@/art/bowlArt.ts';
import { FOOD_ART } from '@/art/foodArt.ts';
import { Glints } from '@/components/BeingRead.tsx';
import { Bounce } from '@/components/Bounce.tsx';
import { Drawing } from '@/components/FoodArt.tsx';
import { bowlPiece, bowlPlaces } from '@/cook/bowl.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { duration, foodArt, opacity, size } from '@/theme/tokens.ts';

/** Where each one stands: from the middle and up from the rim, as shares of the bowl, and how it leans. In the order they fill up. */
const PLACES = [
  { x: 0, up: 0.02, lean: 4 },
  { x: -0.2, up: -0.01, lean: -14 },
  { x: 0.2, up: -0.01, lean: 13 },
  { x: -0.11, up: 0.15, lean: -8 },
  { x: 0.12, up: 0.16, lean: 9 },
] as const;
/** The ones further back are drawn first. */
const BACK_TO_FRONT = [3, 4, 1, 2, 0] as const;

const GLINTS = [
  { x: 0.2, y: 0.22, scale: 1.1 },
  { x: 0.76, y: 0.16, scale: 1.3 },
  { x: 0.5, y: 0.04, scale: 0.9 },
  { x: 0.86, y: 0.46, scale: 0.8 },
  { x: 0.1, y: 0.5, scale: 0.9 },
  { x: 0.6, y: 0.3, scale: 1 },
];

function Piece({ line, place, drops }: { line: string; place: (typeof PLACES)[number]; drops: boolean }) {
  const [fall] = useState(() => new Animated.Value(drops ? 0 : 1));
  useEffect(() => {
    if (!drops) return;
    const drop = Animated.timing(fall, { toValue: 1, duration: duration.slow, easing: Easing.bounce, useNativeDriver: true });
    drop.start();
    return () => {
      drop.stop();
      fall.setValue(1);
    };
  }, [drops, fall]);
  const piece = bowlPiece(line);
  return (
    <Animated.View
      testID={'art' in piece ? `bowl-${piece.art}` : `bowl-${piece.filler}`}
      style={[
        styles.piece,
        {
          left: size.bowl * (0.5 + place.x) - size.bowlFood / 2,
          top: size.bowl * (0.5 - place.up) - size.bowlFood * 0.72,
          opacity: fall.interpolate({ inputRange: [0, 0.15], outputRange: [opacity.none, opacity.full], extrapolate: 'clamp' }),
          transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-size.bowlDrop, 0] }) }, { rotate: `${place.lean}deg` }],
        },
      ]}
    >
      <Drawing shapes={'art' in piece ? FOOD_ART[piece.art] : FILLER[piece.filler]} width={size.bowlFood} />
    </Animated.View>
  );
}

/** `ticked`: the ingredients in it by their number in `lines`, in the order they went in. */
export function GatherBowl({ lines, ticked }: { lines: readonly string[]; ticked: ReadonlySet<number> }) {
  const reduceMotion = useReduceMotion();
  // What was in it when the page opened doesn't drop.
  const [before] = useState(() => new Set(ticked));
  const all = lines.length > 0 && ticked.size === lines.length;
  const [fullBefore] = useState(all);
  const places = bowlPlaces(ticked);
  const line = (foodArt.lineWidth * size.bowlFood) / size.bowl;
  const count = ticked.size;
  const [give] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion || count <= before.size) return;
    const dip = (toValue: number, ms: number) => Animated.timing(give, { toValue, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true });
    const lands = Animated.sequence([Animated.delay(duration.fast), dip(1, duration.basketStagger / 3), dip(0, duration.basketStagger)]);
    lands.start();
    return () => {
      lands.stop();
      give.setValue(0);
    };
  }, [count, before, reduceMotion, give]);
  return (
    <View testID="chef-bowl" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={styles.bowl}>
      <Bounce on={all && !fullBefore} to={size.bowlJump}>
        <Animated.View style={[styles.bowl, { transform: [{ scaleY: give.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }] }]}>
          <Drawing shapes={BOWL_BACK} width={size.bowl} lineWidth={line} />
          {BACK_TO_FRONT.map((p) => {
            const i = places[p];
            return i === null ? null : <Piece key={i} line={lines[i]} place={PLACES[p]} drops={!reduceMotion && !before.has(i)} />;
          })}
          <View style={StyleSheet.absoluteFill}>
            <Drawing shapes={BOWL_FRONT} width={size.bowl} lineWidth={line} />
          </View>
        </Animated.View>
      </Bounce>
      {all && !fullBefore ? <Glints spots={GLINTS} once testID="chef-bowl-full" /> : null}
    </View>
  );
}

const styles = sheet(() => ({
  bowl: { width: size.bowl, height: size.bowl, transformOrigin: 'bottom' },
  piece: { position: 'absolute', width: size.bowlFood, height: size.bowlFood },
}));
