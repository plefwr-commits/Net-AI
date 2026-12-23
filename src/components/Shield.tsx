// Stage 46: the GLP-1 companion's daily shield. A quartered shield: protein
// (top left), water (top right), fiber (bottom left) and meals (bottom right),
// each quarter filling from the bottom like a glass as the day goes. When all
// four are full the rim turns gold, the shield pops, a check lands on it and a
// gold glow breathes around it. With Reduce Motion the quarters jump to their
// level and nothing pops or breathes.

import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { SHIELD_PARTS, type ShieldPart } from '@core/glp1.ts';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, size } from '@/theme/tokens.ts';

import { Icon, type IconName } from './Icon.tsx';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** The shield in a 100 by 116 box. */
const VIEW_W = 100;
const VIEW_H = 116;
const SHIELD_PATH = 'M50 3 L93 17 L93 52 C93 82 75 101 50 113 C25 101 7 82 7 52 L7 17 Z';
const MID_X = 50;
const MID_Y = 58;

export const SHIELD_COLOR: Record<ShieldPart, string> = colorMap(() => ({
  protein: color.shieldProtein,
  water: color.shieldWater,
  fiber: color.shieldFiber,
  meals: color.shieldMeals,
}));
const SHIELD_TRACK: Record<ShieldPart, string> = colorMap(() => ({
  protein: color.shieldProteinTrack,
  water: color.shieldWaterTrack,
  fiber: color.shieldFiberTrack,
  meals: color.shieldMealsTrack,
}));
export const SHIELD_ICON: Record<ShieldPart, IconName> = {
  protein: 'barbell',
  water: 'water',
  fiber: 'leaf',
  meals: 'restaurant',
};

/** Each quarter's box, and where its icon sits (in the 100 by 116 box). */
const QUARTER: Record<ShieldPart, { x: number; y: number; w: number; h: number; iconX: number; iconY: number }> = {
  protein: { x: 0, y: 0, w: MID_X, h: MID_Y, iconX: 29, iconY: 34 },
  water: { x: MID_X, y: 0, w: VIEW_W - MID_X, h: MID_Y, iconX: 71, iconY: 34 },
  fiber: { x: 0, y: MID_Y, w: MID_X, h: VIEW_H - MID_Y, iconX: 32, iconY: 76 },
  meals: { x: MID_X, y: MID_Y, w: VIEW_W - MID_X, h: VIEW_H - MID_Y, iconX: 68, iconY: 76 },
};

const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

function useLevel(target: number, delayMs: number, fromEmpty: boolean): Animated.Value {
  const reduceMotion = useReduceMotion();
  const [level] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : clamp01(target)));
  useEffect(() => {
    const to = clamp01(target);
    if (reduceMotion) {
      level.setValue(to);
      return;
    }
    const rise = Animated.timing(level, { toValue: to, duration: duration.shieldFill, delay: delayMs, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    rise.start();
    return () => rise.stop();
  }, [target, delayMs, reduceMotion, level]);
  return level;
}

function Quarter({ part, fill, delayMs, fromEmpty, gradientId }: { part: ShieldPart; fill: number; delayMs: number; fromEmpty: boolean; gradientId: string }) {
  const q = QUARTER[part];
  const level = useLevel(fill, delayMs, fromEmpty);
  const y = level.interpolate({ inputRange: [0, 1], outputRange: [q.y + q.h, q.y] });
  const height = level.interpolate({ inputRange: [0, 1], outputRange: [0, q.h] });
  return (
    <>
      <Rect x={q.x} y={q.y} width={q.w} height={q.h} fill={SHIELD_TRACK[part]} />
      <AnimatedRect x={q.x} y={y} width={q.w} height={height} fill={`url(#${gradientId})`} />
    </>
  );
}

export interface ShieldProps {
  /** How full each part is, 0 to 1. */
  parts: Record<ShieldPart, number>;
  full: boolean;
  /** The shield's width (its height follows). */
  width?: number;
  /** Show each part's icon on its quarter (the big shield). */
  icons?: boolean;
  /** Fill from empty on first show. */
  fromEmpty?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

export function Shield({ parts, full, width = size.shieldSmall, icons = false, fromEmpty = false, accessibilityLabel, testID }: ShieldProps) {
  const reduceMotion = useReduceMotion();
  const clipId = useSvgId('shieldClip');
  const ids = {
    protein: useSvgId('shieldProtein'),
    water: useSvgId('shieldWater'),
    fiber: useSvgId('shieldFiber'),
    meals: useSvgId('shieldMeals'),
  } satisfies Record<ShieldPart, string>;
  const height = (width * VIEW_H) / VIEW_W;
  const unit = width / VIEW_W;

  // Going up while on screen: a pop and the check landing. Already up: still.
  const wasFull = useRef(full);
  const [pop] = useState(() => new Animated.Value(full || reduceMotion ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(full ? 1 : 0));
  useEffect(() => {
    const before = wasFull.current;
    wasFull.current = full;
    if (!full) {
      pop.setValue(0);
      glow.setValue(0);
      return;
    }
    if (reduceMotion) {
      pop.setValue(1);
      glow.setValue(1);
      return;
    }
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: opacity.muted, duration: duration.shieldGlow, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: opacity.full, duration: duration.shieldGlow, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const show = before
      ? breathe
      : Animated.sequence([
          Animated.parallel([
            Animated.timing(glow, { toValue: 1, duration: duration.shieldFill, useNativeDriver: true }),
            Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
          ]),
          breathe,
        ]);
    show.start();
    return () => show.stop();
  }, [full, reduceMotion, pop, glow]);

  const bounce = pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, size.shieldPopScale, 1] });
  const checkScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const check = width >= size.shieldBig / 2 ? size.shieldCheck : size.shieldCheckSmall;

  return (
    <Animated.View
      style={{ width, height, transform: [{ scale: full && !reduceMotion ? bounce : 1 }] }}
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {full ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: glow }]} testID={testID ? `${testID}-glow` : undefined}>
          <Svg width={width} height={height} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
            <Path d={SHIELD_PATH} fill="none" stroke={color.shieldGlow} strokeWidth={size.shieldGlowWidth} strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      ) : null}
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id={clipId}>
            <Path d={SHIELD_PATH} />
          </ClipPath>
          {SHIELD_PARTS.map((part) => (
            <LinearGradient key={part} id={ids[part]} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={SHIELD_COLOR[part]} />
              <Stop offset="1" stopColor={SHIELD_COLOR[part]} stopOpacity={opacity.glass} />
            </LinearGradient>
          ))}
        </Defs>
        <G clipPath={`url(#${clipId})`}>
          <Rect x={0} y={0} width={VIEW_W} height={VIEW_H} fill={color.surface} />
          {SHIELD_PARTS.map((part, i) => (
            <Quarter key={part} part={part} fill={parts[part]} delayMs={i * duration.shieldStagger} fromEmpty={fromEmpty} gradientId={ids[part]} />
          ))}
          <Line x1={MID_X} y1={0} x2={MID_X} y2={VIEW_H} stroke={color.background} strokeWidth={size.shieldRim} />
          <Line x1={0} y1={MID_Y} x2={VIEW_W} y2={MID_Y} stroke={color.background} strokeWidth={size.shieldRim} />
        </G>
        <Path
          d={SHIELD_PATH}
          fill="none"
          stroke={full ? color.shieldUp : color.shieldRim}
          strokeWidth={full ? size.shieldRimUp : size.shieldRim}
          strokeLinejoin="round"
        />
      </Svg>
      {icons
        ? SHIELD_PARTS.map((part) => {
            const q = QUARTER[part];
            const done = parts[part] >= 1;
            return (
              <View
                key={part}
                pointerEvents="none"
                style={[styles.icon, { left: q.iconX * unit - size.iconMd / 2, top: q.iconY * unit - size.iconMd / 2 }]}
                testID={testID ? `${testID}-${part}${done ? '-done' : ''}` : undefined}
              >
                <Icon name={done ? SHIELD_ICON[part] : (`${SHIELD_ICON[part]}-outline` as IconName)} tint={done ? color.onPrimary : SHIELD_COLOR[part]} />
              </View>
            );
          })
        : null}
      {full ? (
        <Animated.View
          pointerEvents="none"
          testID={testID ? `${testID}-up` : undefined}
          style={[
            styles.check,
            { width: check, height: check, borderRadius: check, left: width / 2 - check / 2, top: height - check * 0.8, transform: [{ scale: reduceMotion ? 1 : checkScale }] },
          ]}
        >
          <Icon name="checkmark" tint={color.onPrimary} small />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = sheet(() => ({
  icon: { position: 'absolute', width: size.iconMd, height: size.iconMd, alignItems: 'center', justifyContent: 'center' },
  check: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.shieldUp,
    borderWidth: size.shieldRim,
    borderColor: color.background,
  },
}));
