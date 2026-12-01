// The liquid orb (Stage 5): Home's other look. A glass orb fills with glowing
// liquid toward the max (or target), in the chosen theme's colors, with a
// rolling wave on top and bubbles rising through it. A thin protein halo
// (orange to gold) closes around it as protein comes in. Over the max it is
// simply full, in the same colors: there is no warning tone. With Reduce
// Motion the liquid is still and the halo and level jump to their final state.

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { color, duration, gradient, opacity, radius, size, type ThemeColors, themes } from '@/theme/tokens.ts';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

/** Two full sine periods across `width`, so sliding by half of it loops seamlessly. */
function wavePath(width: number, amplitude: number, height: number): string {
  const half = width / 2;
  const q = half / 4;
  let d = `M0 ${amplitude}`;
  for (let x = 0; x < width; x += half) {
    d += ` Q${x + q} 0 ${x + 2 * q} ${amplitude} T${x + half} ${amplitude}`;
  }
  return `${d} L${width} ${height} L0 ${height} Z`;
}

function useLoop(ms: number, run: boolean, delayMs = 0) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!run) {
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: ms, delay: delayMs, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t, ms, run, delayMs]);
  return t;
}

/** A bubble rising from the bottom of the liquid and fading at the surface. */
function Bubble({ left, delayMs, inner, run }: { left: number; delayMs: number; inner: number; run: boolean }) {
  const t = useLoop(duration.bubbleRise, run, delayMs);
  if (!run) return null;
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -inner * 0.7] });
  const fade = t.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [opacity.none, opacity.muted, opacity.muted, opacity.none] });
  return <Animated.View pointerEvents="none" style={[styles.bubble, { left, opacity: fade, transform: [{ translateY }] }]} />;
}

export interface LiquidOrbProps {
  /** Calories so far over the max (or target), 0..1 (more shows full). */
  energy: number;
  /** Protein so far over the target, 0..1. */
  protein: number;
  diameter?: number;
  theme?: ThemeColors;
  /** Fill from empty on first show (a preview). */
  fromEmpty?: boolean;
  /** Stops the wave and bubbles (the screen is covered by another one). */
  paused?: boolean;
  children?: ReactNode;
  testID?: string;
}

export function LiquidOrb({ energy, protein, diameter = size.rings, theme = themes.lime, fromEmpty = false, paused = false, children, testID }: LiquidOrbProps) {
  const reduceMotion = useReduceMotion();
  const haloId = useSvgId('haloGrad');
  const liquidId = useSvgId('liquidGrad');
  const level = clamp01(energy);
  const halo = clamp01(protein);
  const stroke = size.haloStroke;
  const center = diameter / 2;
  const haloRadius = (diameter - stroke) / 2;
  const inner = diameter - 2 * (stroke + size.haloGap);
  const circumference = 2 * Math.PI * haloRadius;

  const [fill] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : level));
  const [sweep] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : halo));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(level);
      sweep.setValue(halo);
      return;
    }
    const config = { duration: duration.ringSweep, easing: Easing.out(Easing.cubic) };
    const move = Animated.parallel([
      Animated.timing(fill, { ...config, toValue: level, useNativeDriver: true }),
      Animated.timing(sweep, { ...config, toValue: halo, useNativeDriver: false }),
    ]);
    move.start();
    return () => move.stop();
  }, [level, halo, reduceMotion, fill, sweep]);

  const moving = !reduceMotion && !paused;
  const wave = useLoop(duration.wave, moving);
  const backWave = useLoop(duration.wave * 1.6, moving);
  const waveWidth = inner * 2;
  const amplitude = size.waveHeight;
  // The liquid's top sits at the level; the wave rides on it (hidden when full).
  const translateY = fill.interpolate({ inputRange: [0, 1], outputRange: [inner + amplitude, 0], extrapolate: 'clamp' });
  const slide = wave.interpolate({ inputRange: [0, 1], outputRange: [0, -inner] });
  const slideBack = backWave.interpolate({ inputRange: [0, 1], outputRange: [-inner, 0] });
  const dashOffset = sweep.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });
  const path = wavePath(waveWidth, amplitude, inner + amplitude);

  return (
    <View style={{ width: diameter, height: diameter }} testID={testID} accessibilityRole="image">
      <Svg width={diameter} height={diameter} style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={haloId} x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gradient.protein[0]} />
            <Stop offset="1" stopColor={gradient.protein[1]} />
          </SvgGradient>
        </Defs>
        <Circle cx={center} cy={center} r={haloRadius} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={haloRadius}
          stroke={`url(#${haloId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>

      <View style={[styles.glass, { width: inner, height: inner, borderRadius: inner / 2, top: stroke + size.haloGap, left: stroke + size.haloGap, shadowColor: theme.tip }]}>
        <Animated.View style={[styles.liquid, { height: inner + amplitude, transform: [{ translateY }] }]}>
          {/* The back wave, darker and slower, gives the liquid depth. */}
          <Animated.View style={[styles.wave, { width: waveWidth, opacity: opacity.muted, transform: [{ translateX: slideBack }] }]}>
            <Svg width={waveWidth} height={inner + amplitude}>
              <Path d={path} fill={theme.energy[1]} />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.wave, { width: waveWidth, top: amplitude / 3, transform: [{ translateX: slide }] }]}>
            <Svg width={waveWidth} height={inner + amplitude}>
              <Defs>
                <SvgGradient id={liquidId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={theme.energy[0]} />
                  <Stop offset="1" stopColor={theme.energy[1]} />
                </SvgGradient>
              </Defs>
              <Path d={path} fill={`url(#${liquidId})`} />
            </Svg>
          </Animated.View>
          <Bubble left={inner * 0.28} delayMs={0} inner={inner} run={moving && level > 0.15} />
          <Bubble left={inner * 0.55} delayMs={duration.bubbleRise / 3} inner={inner} run={moving && level > 0.15} />
          <Bubble left={inner * 0.72} delayMs={(duration.bubbleRise * 2) / 3} inner={inner} run={moving && level > 0.15} />
        </Animated.View>
        {/* Darkens the liquid behind the number so it always reads. */}
        <View style={[StyleSheet.absoluteFill, styles.tint]} />
        <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.shine]} />
      </View>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  glass: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: color.orbTrack,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
  },
  liquid: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  wave: { position: 'absolute', left: 0, top: 0 },
  bubble: {
    position: 'absolute',
    bottom: size.bubble,
    width: size.bubble,
    height: size.bubble,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.text,
  },
  tint: { backgroundColor: color.backgroundDeep, opacity: opacity.track * 3 },
  shine: { opacity: opacity.soft },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
