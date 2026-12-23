// The streak flame: an amber-to-gold flame that flickers while the streak is
// alive, and sits dim when it isn't. It heats up with the streak (Stage 6): from
// 7 days it burns bigger with a glow, and from 30 days it goes blue-hot.
// "Freeze used" shows the day after a freeze, with no guilt. Still with Reduce
// Motion.

import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useSvgId } from '@/hooks/useSvgId.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

const FLAME =
  'M12 2.5c1.6 3.3 5.2 5.4 5.2 10a5.2 5.2 0 0 1-10.4 0c0-2.3 1.1-3.8 2.3-5.1.4 1.5 1.2 2.5 2.3 2.7-.1-2.8-.4-5.2.6-7.6z';
const CORE = 'M12 11.2c.9 1.5 2.3 2.4 2.3 4.2a2.3 2.3 0 0 1-4.6 0c0-1.1.6-1.8 1.2-2.4.1.7.5 1.1 1 1.2 0-1.1-.2-2.1.1-3z';

export interface StreakFlameProps {
  count: number;
  lit: boolean;
  /** One short line under the count ("Freeze used", restart copy). */
  note?: string | null;
  label: string;
  testID?: string;
}

export type FlameTier = 'flame' | 'blaze' | 'inferno';

/** How hot a streak burns. */
export function flameTier(streak: number): FlameTier {
  if (streak >= 30) return 'inferno';
  if (streak >= 7) return 'blaze';
  return 'flame';
}

export function FlameIcon({ lit, big = false, tier = 'flame' }: { lit: boolean; big?: boolean; tier?: FlameTier }) {
  const reduceMotion = useReduceMotion();
  const flameId = useSvgId('flameGrad');
  const [flicker] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!lit || reduceMotion) {
      flicker.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 1, duration: duration.flicker / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0, duration: duration.flicker / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lit, reduceMotion, flicker]);
  const hot = lit && tier !== 'flame';
  const scaleY = flicker.interpolate({ inputRange: [0, 1], outputRange: [1, hot ? 1.14 : 1.08] });
  const scaleX = flicker.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] });
  const box = (big ? size.iconLg * 1.5 : size.statIcon) * (hot ? 1.15 : 1);
  const colors = lit && tier === 'inferno' ? gradient.flameHot : gradient.flame;
  return (
    <Animated.View
      testID={lit ? `flame-${tier}` : 'flame-out'}
      style={[{ width: box, height: box, transform: [{ scaleX }, { scaleY }] }, hot ? [styles.glow, { shadowColor: colors[1] }] : null]}
    >
      <Svg width={box} height={box} viewBox="0 0 24 24">
        <Defs>
          <LinearGradient id={flameId} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Path d={FLAME} fill={lit ? `url(#${flameId})` : color.flameUnlit} />
        {lit ? <Path d={CORE} fill={color.bright} /> : null}
      </Svg>
    </Animated.View>
  );
}

export function StreakFlame({ count, lit, note, label, testID }: StreakFlameProps) {
  return (
    <View style={styles.wrap} testID={testID} accessible accessibilityLabel={note ? `${label}. ${note}` : label}>
      <FlameIcon lit={lit} />
      <AppText variant="headline" weight="bold" tone={lit ? 'default' : 'muted'}>
        {String(count)}
      </AppText>
      {note ? (
        <AppText variant="caption" tone="secondary" align="center">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { alignItems: 'center', gap: spacing.xxs },
  glow: { shadowOpacity: opacity.full, shadowRadius: size.glowBlur / 2, shadowOffset: { width: 0, height: 0 } },
}));
