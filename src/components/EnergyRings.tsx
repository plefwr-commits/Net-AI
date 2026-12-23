// Home's centerpiece: two rings that close as the day fills. Energy (calories)
// on the outside in the chosen theme (stone by default), protein inside in amber to gold. A white
// dot rides the end of each ring (no glow). Over the max the energy ring is simply full,
// in the same colors: there is no warning tone. With Reduce Motion the rings
// jump to their final state.
// Stage 29: protein can lead, on the outside (the bigger ring), with energy inside.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, size, type ThemeColors, themes } from '@/theme/tokens.ts';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const clamp01 = (n: number) => Math.min(Math.max(n, 0), 1);

/** One ring's sweep: the arc length (JS) and the tip's turn (native), moving together. */
function useSweep(fill: number, fromEmpty: boolean, delayMs: number) {
  const reduceMotion = useReduceMotion();
  const target = clamp01(fill);
  const [progress] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : target));
  const [spin] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : target));
  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(target);
      spin.setValue(target);
      return;
    }
    const config = { toValue: target, duration: duration.ringSweep, delay: delayMs, easing: Easing.out(Easing.cubic) };
    const sweep = Animated.parallel([
      Animated.timing(progress, { ...config, useNativeDriver: false }),
      Animated.timing(spin, { ...config, useNativeDriver: true }),
    ]);
    sweep.start();
    return () => sweep.stop();
  }, [target, reduceMotion, delayMs, progress, spin]);
  return { progress, spin };
}

function Arc({ progress, radius, stroke, center, gradientId, track }: { progress: Animated.Value; radius: number; stroke: number; center: number; gradientId: string; track: string }) {
  const circumference = 2 * Math.PI * radius;
  const dashOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });
  return (
    <>
      <Circle cx={center} cy={center} r={radius} stroke={track} strokeWidth={stroke} fill="none" />
      <AnimatedCircle
        cx={center}
        cy={center}
        r={radius}
        stroke={`url(#${gradientId})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${center} ${center})`}
      />
    </>
  );
}

/** The bright tip turns with the ring's end; rotating keeps it on the arc. */
function Tip({ spin, radius, center }: { spin: Animated.Value; radius: number; center: number }) {
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const fade = spin.interpolate({ inputRange: [0, 0.02, 1], outputRange: [opacity.none, opacity.full, opacity.full] });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ rotate }] }]}>
      <View style={[styles.tip, { top: center - radius - size.ringTip / 2, left: center - size.ringTip / 2 }]} />
    </Animated.View>
  );
}

export interface EnergyRingsProps {
  /** Calories so far over the max (or target), 0..1 (more than 1 shows full). */
  energy: number;
  /** Protein so far over the target, 0..1. */
  protein: number;
  diameter?: number;
  /** Fill from empty on first show (the Setup reveal). */
  fromEmpty?: boolean;
  delayMs?: number;
  /** The energy ring's colors (a Stage 5 theme); stone by default. */
  theme?: ThemeColors;
  /** Which ring is on the outside (Stage 29). */
  lead?: 'energy' | 'protein';
  children?: ReactNode;
  testID?: string;
}

export function EnergyRings({ energy, protein, diameter = size.rings, fromEmpty = false, delayMs = 0, theme = themes.lime, lead = 'energy', children, testID }: EnergyRingsProps) {
  // Smaller rings are thinner too, so the numbers inside keep their room.
  const scale = diameter / size.rings;
  const stroke = Math.round(size.ringsStroke * scale);
  const center = diameter / 2;
  const outer = (diameter - stroke) / 2;
  const inner = outer - stroke - Math.round(size.ringsGap * scale);
  const energyR = lead === 'protein' ? inner : outer;
  const proteinR = lead === 'protein' ? outer : inner;
  const energyId = useSvgId('energyGrad');
  const proteinId = useSvgId('proteinGrad');
  const energySweep = useSweep(energy, fromEmpty, delayMs);
  const proteinSweep = useSweep(protein, fromEmpty, delayMs + duration.stagger);
  return (
    <View style={{ width: diameter, height: diameter }} testID={testID} accessibilityRole="image">
      <Svg width={diameter} height={diameter} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={energyId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={theme.energy[0]} />
            <Stop offset="0.5" stopColor={theme.energy[1]} />
            <Stop offset="1" stopColor={theme.energy[0]} />
          </LinearGradient>
          <LinearGradient id={proteinId} x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gradient.proteinBand[0]} />
            <Stop offset="0.3" stopColor={gradient.proteinBand[1]} />
            <Stop offset="0.5" stopColor={gradient.proteinBand[2]} />
            <Stop offset="0.75" stopColor={gradient.proteinBand[3]} />
            <Stop offset="1" stopColor={gradient.proteinBand[4]} />
          </LinearGradient>
        </Defs>
        <Arc progress={energySweep.progress} radius={energyR} stroke={stroke} center={center} gradientId={energyId} track={color.orbTrack} />
        <Arc progress={proteinSweep.progress} radius={proteinR} stroke={stroke} center={center} gradientId={proteinId} track={color.ringTrack} />
      </Svg>
      <Tip spin={energySweep.spin} radius={energyR} center={center} />
      <Tip spin={proteinSweep.spin} radius={proteinR} center={center} />
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = sheet(() => ({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  tip: {
    position: 'absolute',
    width: size.ringTip,
    height: size.ringTip,
    borderRadius: size.ringTip,
    backgroundColor: color.bright,
  },
}));
