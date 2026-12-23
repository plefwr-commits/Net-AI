// The protein ring on its own (the protein win): amber to gold.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, size } from '@/theme/tokens.ts';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export interface ProteinRingProps {
  /** 0..1 */
  fill: number;
  diameter?: number;
  stroke?: number;
  /** Sweep in from empty when it appears. */
  fromEmpty?: boolean;
  children?: ReactNode;
  testID?: string;
}

export function ProteinRing({ fill, diameter = size.proteinRing, stroke = size.proteinRingStroke, fromEmpty = false, children, testID }: ProteinRingProps) {
  const reduceMotion = useReduceMotion();
  const gradId = useSvgId('proteinOnly');
  const target = Math.min(Math.max(fill, 0), 1);
  const [progress] = useState(() => new Animated.Value(fromEmpty && !reduceMotion ? 0 : target));
  const radius = (diameter - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = diameter / 2;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(target);
      return;
    }
    const animation = Animated.timing(progress, { toValue: target, duration: duration.ringSweep, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [target, reduceMotion, progress]);

  const dashOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });

  return (
    <View style={{ width: diameter, height: diameter }} testID={testID} accessibilityRole="progressbar">
      <Svg width={diameter} height={diameter}>
        <Defs>
          <LinearGradient id={gradId} x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gradient.proteinBand[0]} />
            <Stop offset="0.3" stopColor={gradient.proteinBand[1]} />
            <Stop offset="0.5" stopColor={gradient.proteinBand[2]} />
            <Stop offset="0.75" stopColor={gradient.proteinBand[3]} />
            <Stop offset="1" stopColor={gradient.proteinBand[4]} />
          </LinearGradient>
        </Defs>
        <Circle cx={center} cy={center} r={radius} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = sheet(() => ({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
}));
