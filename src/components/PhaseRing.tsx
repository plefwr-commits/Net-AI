// Stage 47: cycle-aware mode's ring. One lap is one cycle, split into its
// phases (period amber, follicular gold, ovulation bright gold, luteal stone), with
// the phase you're in lit up and the rest dimmed. Today's dot sweeps around
// from the top to today's day and breathes there. With Reduce Motion it sits
// still on today.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { CyclePhase, PhaseSpan } from '@core/cycle.ts';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, size } from '@/theme/tokens.ts';

export const PHASE_COLOR: Record<CyclePhase, string> = colorMap(() => ({
  period: color.cyclePeriod,
  follicular: color.cycleFollicular,
  ovulation: color.cycleOvulation,
  luteal: color.cycleLuteal,
}));
export const PHASE_SOFT: Record<CyclePhase, string> = colorMap(() => ({
  period: color.cyclePeriodSoft,
  follicular: color.cycleFollicularSoft,
  ovulation: color.cycleOvulationSoft,
  luteal: color.cycleLutealSoft,
}));

export interface PhaseRingProps {
  spans: readonly PhaseSpan[];
  length: number;
  day: number;
  phase: CyclePhase;
  big?: boolean;
  children?: ReactNode;
  accessibilityLabel?: string;
  testID?: string;
}

export function PhaseRing({ spans, length, day, phase, big = false, children, accessibilityLabel, testID }: PhaseRingProps) {
  const reduceMotion = useReduceMotion();
  const diameter = big ? size.cycleRingBig : size.cycleRing;
  const stroke = big ? size.cycleRingStrokeBig : size.cycleRingStroke;
  const dot = big ? size.cycleDotBig : size.cycleDot;
  const center = diameter / 2;
  const radius = (diameter - Math.max(stroke, dot)) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = stroke * 1.2;
  const target = Math.min(Math.max((day - 0.5) / length, 0), 1);

  const [spin] = useState(() => new Animated.Value(reduceMotion ? target : 0));
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) {
      spin.setValue(target);
      breath.setValue(0);
      return;
    }
    const show = Animated.sequence([
      Animated.timing(spin, { toValue: target, duration: duration.cycleSweep, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(breath, { toValue: 1, duration: duration.cycleBreath, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(breath, { toValue: 0, duration: duration.cycleBreath, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      ),
    ]);
    show.start();
    return () => show.stop();
  }, [target, reduceMotion, spin, breath]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] });

  return (
    <View style={{ width: diameter, height: diameter }} testID={testID} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Svg width={diameter} height={diameter} style={StyleSheet.absoluteFill}>
        <Circle cx={center} cy={center} r={radius} stroke={color.cycleTrack} strokeWidth={stroke} fill="none" />
        {spans.map((span) => {
          const start = ((span.from - 1) / length) * circumference + gap / 2;
          const arc = Math.max(((span.to - span.from + 1) / length) * circumference - gap, 0.1);
          return (
            <Circle
              key={span.phase}
              cx={center}
              cy={center}
              r={radius}
              stroke={PHASE_COLOR[span.phase]}
              strokeOpacity={span.phase === phase ? opacity.full : opacity.soft}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${arc} ${circumference}`}
              strokeDashoffset={-start}
              transform={`rotate(-90 ${center} ${center})`}
            />
          );
        })}
      </Svg>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Animated.View
          testID={testID ? `${testID}-today` : undefined}
          style={[
            styles.dot,
            {
              width: dot,
              height: dot,
              borderRadius: dot,
              top: center - radius - dot / 2,
              left: center - dot / 2,
              backgroundColor: PHASE_COLOR[phase],
              shadowColor: PHASE_COLOR[phase],
              transform: [{ scale }],
            },
          ]}
        />
      </Animated.View>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = sheet(() => ({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    borderWidth: size.borderWidth * 2,
    borderColor: color.text,
    shadowOpacity: opacity.full,
    shadowRadius: size.cycleDot,
    shadowOffset: { width: 0, height: 0 },
  },
}));
