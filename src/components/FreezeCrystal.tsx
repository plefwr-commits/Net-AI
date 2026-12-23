// Stage 56: a streak freeze is a pearl crystal. A held one is solid (pearl on
// top, stone below) with a shine on its top facet; the next one fills
// from the bottom, a day at a time; one not earned yet is glass. A new crystal
// pops in with a spring. With Reduce Motion nothing pops and the fill just sits
// at its level.

import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { ClipPath, Defs, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, size, spacing } from '@/theme/tokens.ts';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** The crystal in a 40 by 48 box: a tall hexagon with an inner table facet. */
const VIEW_W = 40;
const VIEW_H = 48;
const OUTER = '20,2 37,13 37,35 20,46 3,35 3,13';
const INNER = '20,11 29,16.5 29,31.5 20,37 11,31.5 11,16.5';
/** The edges from each outer corner to its inner one. */
const FACETS = 'M20 2 L20 11 M37 13 L29 16.5 M37 35 L29 31.5 M20 46 L20 37 M3 35 L11 31.5 M3 13 L11 16.5';
/** The top-left facet, where the light catches. */
const SHINE = '3,13 20,2 20,11 11,16.5';

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

export interface FreezeCrystalProps {
  /** How much ice it holds: 1 is a held freeze, 0 is glass, in between is the next one filling. */
  fill: number;
  width?: number;
  /** Fill up from empty when it first shows (the freezes sheet). */
  fromEmpty?: boolean;
  testID?: string;
}

export function FreezeCrystal({ fill, width = size.freezeGemSmall, fromEmpty = false, testID }: FreezeCrystalProps) {
  const reduceMotion = useReduceMotion();
  const clipId = useSvgId('freezeClip');
  const iceId = useSvgId('freezeIce');
  const [level] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : clamp01(fill)));
  useEffect(() => {
    const to = clamp01(fill);
    if (reduceMotion) {
      level.setValue(to);
      return;
    }
    const rise = Animated.timing(level, { toValue: to, duration: duration.freezeFill, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    rise.start();
    return () => rise.stop();
  }, [fill, reduceMotion, level]);

  const y = level.interpolate({ inputRange: [0, 1], outputRange: [VIEW_H, 0] });
  const iceHeight = level.interpolate({ inputRange: [0, 1], outputRange: [0, VIEW_H] });
  const solid = fill >= 1;
  return (
    <View testID={testID} style={{ width, height: (width * VIEW_H) / VIEW_W }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
        <Defs>
          <LinearGradient id={iceId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.freeze} />
            <Stop offset="1" stopColor={color.freezeDeep} />
          </LinearGradient>
          <ClipPath id={clipId}>
            <Polygon points={OUTER} />
          </ClipPath>
        </Defs>
        <Polygon points={OUTER} fill={color.freezeFaint} />
        <AnimatedRect x={0} y={y} width={VIEW_W} height={iceHeight} fill={`url(#${iceId})`} clipPath={`url(#${clipId})`} />
        {solid ? <Polygon points={SHINE} fill={color.freezeShine} /> : null}
        <Polygon points={INNER} fill="none" stroke={solid ? color.freezeShine : color.freezeEmpty} strokeWidth={1.2} />
        <Path d={FACETS} stroke={solid ? color.freezeShine : color.freezeEmpty} strokeWidth={1.2} />
        <Polygon points={OUTER} fill="none" stroke={solid ? color.freeze : color.freezeSoft} strokeWidth={2} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export interface FreezeCrystalsProps {
  held: number;
  max: number;
  /** Days done toward the next freeze, out of `every`. */
  toward: number;
  every: number;
  width?: number;
  fromEmpty?: boolean;
  accessibilityLabel: string;
  onPress?: () => void;
  testID?: string;
}

/** The row of crystals: held ones solid, the next one filling, the rest glass. A newly held one pops in. */
export function FreezeCrystals({ held, max, toward, every, width = size.freezeGemSmall, fromEmpty = false, accessibilityLabel, onPress, testID = 'freeze-crystals' }: FreezeCrystalsProps) {
  const reduceMotion = useReduceMotion();
  const before = useRef(held);
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const was = before.current;
    before.current = held;
    if (held <= was || reduceMotion) return;
    pop.setValue(0);
    const spring = Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [held, reduceMotion, pop]);

  const popScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const popGlow = pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [opacity.none, opacity.full, opacity.none] });
  const crystals = Array.from({ length: max }, (_, i) => {
    const kind = i < held ? 'full' : i === held ? 'next' : 'empty';
    const fill = kind === 'full' ? 1 : kind === 'next' ? toward / every : 0;
    const isNew = i === held - 1;
    return (
      <Animated.View key={i} style={isNew ? { transform: [{ scale: popScale }] } : null}>
        {isNew ? <Animated.View pointerEvents="none" style={[styles.burst, { opacity: popGlow, width: width * 1.6, height: width * 1.6, borderRadius: width }]} /> : null}
        <FreezeCrystal fill={fill} width={width} fromEmpty={fromEmpty} testID={`freeze-crystal-${kind}`} />
      </Animated.View>
    );
  });
  const row = <View style={[styles.row, { gap: width > size.freezeGemSmall ? spacing.md : spacing.xxs }]}>{crystals}</View>;
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={accessibilityLabel}>
        {row}
      </View>
    );
  }
  return (
    <Pressable testID={testID} onPress={onPress} hitSlop={spacing.md} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {row}
    </Pressable>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  burst: {
    position: 'absolute',
    alignSelf: 'center',
    top: '-30%',
    backgroundColor: color.freezeSoft,
  },
}));
