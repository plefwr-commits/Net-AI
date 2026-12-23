// One step on a 1 to 5 scale (Stage 44's feel check, Stage 45's hunger and
// fullness): a round bubble that pops when picked. Bigger steps glow a little
// more, so a row reads low to high at a glance. With Reduce Motion on, nothing pops.

import { useEffect, useState } from 'react';
import { Animated, Pressable } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { opacity, radius, size } from '@/theme/tokens.ts';

export function ScaleBubble({
  testID,
  label,
  n,
  of,
  picked,
  tint,
  soft,
  onPress,
}: {
  testID: string;
  label: string;
  n: number;
  of: number;
  picked: boolean;
  tint: string;
  soft: string;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!picked || reduceMotion) return;
    scale.setValue(size.feelPopScale);
    const pop = Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true });
    pop.start();
    return () => pop.stop();
  }, [picked, reduceMotion, scale]);
  const ring = { borderColor: tint, opacity: picked ? opacity.full : opacity.muted + (n / of) * (opacity.full - opacity.muted) };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: picked }} hitSlop={size.hitSlop} onPress={onPress}>
      <Animated.View style={[styles.bubble, ring, { backgroundColor: picked ? tint : soft }, { transform: [{ scale }] }]}>
        <AppText variant="caption" weight="semibold" tone={picked ? 'onPrimary' : 'default'}>
          {String(n)}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = sheet(() => ({
  bubble: {
    width: size.feelBubble,
    height: size.feelBubble,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
