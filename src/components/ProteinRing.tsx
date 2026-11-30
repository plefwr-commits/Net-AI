// The protein ring: fills toward today's protein target. Protein is the win.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, size } from '@/theme/tokens.ts';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const START_AT_TOP = '-90deg';

export interface ProteinRingProps {
  /** 0..1 */
  fill: number;
  diameter?: number;
  stroke?: number;
  children?: ReactNode;
  testID?: string;
}

export function ProteinRing({ fill, diameter = size.proteinRing, stroke = size.proteinRingStroke, children, testID }: ProteinRingProps) {
  const reduceMotion = useReduceMotion();
  const target = Math.min(Math.max(fill, 0), 1);
  const [progress] = useState(() => new Animated.Value(target));
  const radius = (diameter - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(target);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: target,
      duration: duration.orbFill,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [target, reduceMotion, progress]);

  const dashOffset = progress.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] });
  const center = diameter / 2;

  return (
    <View style={{ width: diameter, height: diameter }} testID={testID} accessibilityRole="progressbar">
      <Svg width={diameter} height={diameter} style={styles.svg}>
        <Circle cx={center} cy={center} r={radius} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={color.ringFill}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.center}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  svg: { transform: [{ rotate: START_AT_TOP }] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
