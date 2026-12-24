// A new level or badge: a card drops in at the top with confetti and a haptic,
// then tucks away on its own (or on a tap). Not a full-screen moment, so it
// never takes the one moment an app open gets.

import { useEffect, useEffectEvent, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound, type SoundName } from '@/lib/sounds.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface CelebrationToastProps {
  title: string;
  body: string;
  icon: IconName;
  /** The medal's color. */
  tint?: string;
  sound?: SoundName;
  testID?: string;
  /** A tap does this and puts the card away (without it, a tap only puts it away). */
  onPress?: () => void;
  onDone: () => void;
}

export function CelebrationToast({ title, body, icon, tint = color.gold, sound = 'level', testID, onPress, onDone }: CelebrationToastProps) {
  const reduceMotion = useReduceMotion();
  const [drop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const done = useEffectEvent(() => onDone());
  const chime = useEffectEvent(() => playSound(sound));

  useEffect(() => {
    playHaptic('milestone');
    chime();
    if (!reduceMotion) {
      Animated.spring(drop, { toValue: 1, useNativeDriver: true }).start();
    }
    const timer = setTimeout(() => done(), duration.levelUpHold);
    return () => clearTimeout(timer);
  }, [drop, reduceMotion]);

  const translateY = drop.interpolate({ inputRange: [0, 1], outputRange: [-size.ideaCard / 2, 0] });
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Confetti play={!reduceMotion} />
      <Animated.View style={{ transform: [{ translateY }], opacity: drop }}>
        <Pressable testID={testID} accessibilityRole="button" accessibilityLiveRegion="polite" onPress={() => { onPress?.(); onDone(); }} style={styles.card}>
          <View style={[styles.medal, { backgroundColor: tint }]}>
            <Icon name={icon} tint={color.onPrimary} />
          </View>
          <View style={styles.text}>
            <AppText variant="title" weight="bold">
              {title}
            </AppText>
            <AppText variant="small" tone="secondary">
              {body}
            </AppText>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: spacing.xxl, paddingHorizontal: spacing.lg },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceHigh,
    // A floating card casts a soft dark shadow, never a colored glow.
    shadowColor: color.shadow,
    shadowOpacity: opacity.muted,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: spacing.sm },
  },
  medal: { width: size.levelBadge, height: size.levelBadge, borderRadius: radius.pill, backgroundColor: color.gold, alignItems: 'center', justifyContent: 'center' },
  text: { gap: spacing.xxs, flexShrink: 1 },
}));
