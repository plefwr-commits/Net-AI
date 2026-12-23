// How far the plan is built, beside the way back on every setup question. The
// first question (what you want to do) is worth a first piece of it, so the bar
// has already moved when the basics start.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

/** The percent the first question is worth. */
export const GOAL_SHARE = 10;

/** "Your plan: 40% built": one gold bar that grows with every answer (Stage 24), and the only progress sign there is. */
export function BuiltBar({ pct, step, count }: { pct: number; step?: number; count?: number }) {
  const reduceMotion = useReduceMotion();
  const built = copy.setup.built(Math.round(pct));
  const [fill] = useState(() => new Animated.Value(pct));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(pct);
      return;
    }
    const anim = Animated.spring(fill, { toValue: pct, friction: 7, tension: 60, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [pct, fill, reduceMotion]);
  return (
    <View style={styles.built} testID="setup-built" accessible accessibilityLabel={step && count ? copy.setup.stepDots(step, count) : built}>
      <AppText variant="caption" weight="semibold" tone="accent" testID="setup-built-text">
        {built}
      </AppText>
      <View style={styles.builtTrack}>
        <Animated.View style={[styles.builtFill, { width: fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]}>
          <LinearGradient colors={gradient.flame} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  built: { gap: spacing.xs },
  builtTrack: { alignSelf: 'stretch', height: size.chefBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  builtFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
}));
