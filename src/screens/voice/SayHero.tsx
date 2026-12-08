// The way into Talk to log: a wide glowing card with a small breathing mic orb.
// Used on Log food and at the top of the "+" menu, and (with its own icon and
// colors) for Eating out's "Snap the menu" (Stage 36).

import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function SayHero({
  title,
  hint,
  onPress,
  testID,
  icon = 'mic',
  colors = gradient.energy,
  edge = color.accent,
  glow = color.accentSoft,
}: {
  title: string;
  hint: string;
  onPress: () => void;
  testID: string;
  icon?: IconName;
  colors?: readonly [string, string];
  edge?: string;
  /** The soft halo behind the orb. */
  glow?: string;
}) {
  const reduceMotion = useReduceMotion();
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const half = duration.coachBreath / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, { toValue: 1, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breath, { toValue: 0, duration: half, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breath, reduceMotion]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      onPress={() => {
        playHaptic('select');
        onPress();
      }}
      style={({ pressed }) => [styles.card, { borderColor: edge, opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <View style={styles.orbWrap}>
        <Animated.View style={[styles.halo, { backgroundColor: glow, opacity: breath.interpolate({ inputRange: [0, 1], outputRange: [opacity.soft, opacity.muted] }) }]} />
        <Animated.View style={{ transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, size.voiceBreath] }) }] }}>
          <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.orb}>
            <Ionicons name={icon} size={size.iconLg} color={color.onPrimary} />
          </LinearGradient>
        </Animated.View>
      </View>
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="extrabold">
          {title}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={2}>
          {hint}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={edge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.surfaceRaised,
  },
  orbWrap: { width: size.voiceHeroOrb, height: size.voiceHeroOrb, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: size.voiceHeroOrb, height: size.voiceHeroOrb, borderRadius: radius.pill },
  orb: { width: size.touchMin + spacing.sm, height: size.touchMin + spacing.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
});
