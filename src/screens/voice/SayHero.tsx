// The way into Talk to log: a row like every other row, with a gold mic
// that breathes. Used on Log food and at the top of the "+" menu, and (with its
// own icon) for Eating out's "Snap the menu" (Stage 36).

import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

export function SayHero({
  title,
  hint,
  onPress,
  testID,
  icon = 'mic',
}: {
  title: string;
  hint: string;
  onPress: () => void;
  testID: string;
  icon?: IconName;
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
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <Animated.View
        style={[
          styles.orb,
          { transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [1, size.voiceBreath] }) }] },
        ]}
      >
        <Ionicons name={icon} size={size.iconRow} color={color.onPrimary} />
      </Animated.View>
      <View style={styles.text}>
        <AppText weight="semibold">
          {title}
        </AppText>
        <AppText variant="small" tone="secondary" numberOfLines={2}>
          {hint}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    minHeight: size.rowMin,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  orb: {
    width: size.iconTile,
    height: size.iconTile,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    backgroundColor: color.chosen,
  },
  text: { flex: 1, gap: spacing.xxs },
}));
