// What a screen shows while its numbers are on the way (it was opened straight
// from a link, before Home had loaded): pale cards the shape of what's coming,
// breathing slowly. Never zeros that turn out not to be true. Still with Reduce
// Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { Screen } from './Screen.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';

/** The whole screen, holding its shape. */
export function HoldingScreen({ title, line, tab = false }: { title?: string; line?: string; tab?: boolean }) {
  return (
    <Screen tab={tab}>
      {title ? <ScreenHeader title={title} line={line} /> : null}
      <Holding />
    </Screen>
  );
}

function Holding() {
  const reduceMotion = useReduceMotion();
  const [breath] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const ease = Easing.inOut(Easing.quad);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: opacity.muted, duration: duration.slow, easing: ease, useNativeDriver: true }),
        Animated.timing(breath, { toValue: 1, duration: duration.slow, easing: ease, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduceMotion]);
  return (
    <Animated.View style={[styles.wrap, { opacity: breath }]} testID="holding" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {[size.photoCard, size.rowMin, size.photoCard].map((height, i) => (
        <View key={i} style={[styles.card, { height }]}>
          <View style={[styles.line, styles.short]} />
          <View style={styles.line} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.md },
  card: {
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.md,
  },
  line: { height: spacing.md, borderRadius: radius.pill, backgroundColor: color.surfaceRaised },
  short: { width: '45%' },
}));
