// ONE primary button per screen: a glowing energy-gradient pill that springs
// under the finger. Every other action is a SecondaryButton (glass with a
// mint edge) or a TextLink.

import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shown instead of the label while busy (the button stays pressable-disabled). */
  busyLabel?: string;
  busy?: boolean;
  testID?: string;
  /** Something drawn before the label (an icon). */
  leading?: ReactNode;
}

/** A gentle press-in squash, released with a spring. Nothing with Reduce Motion. */
function usePressScale() {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  return {
    scale,
    pressIn: () => {
      if (reduceMotion) return;
      Animated.timing(scale, { toValue: size.pressScale, duration: duration.pressIn, useNativeDriver: true }).start();
    },
    pressOut: () => {
      if (reduceMotion) return;
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
    },
  };
}

export function PrimaryButton({ label, onPress, disabled = false, busy = false, busyLabel, testID, leading }: ButtonProps) {
  const inactive = disabled || busy;
  const press = usePressScale();
  return (
    <Animated.View style={[inactive ? null : styles.glow, { transform: [{ scale: press.scale }] }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled: inactive, busy }}
        aria-disabled={inactive}
        aria-busy={busy}
        disabled={inactive}
        onPress={onPress}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={({ pressed }) => [
          styles.primary,
          { backgroundColor: inactive ? color.primaryDisabled : pressed ? color.primaryPressed : color.primary },
        ]}
      >
        {inactive ? null : (
          <LinearGradient colors={gradient.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        )}
        {leading}
        <AppText variant="bodyLarge" weight="extrabold" tone={inactive ? 'muted' : 'onPrimary'} align="center">
          {busy && busyLabel ? busyLabel : label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export function SecondaryButton({ label, onPress, disabled = false, testID, leading }: ButtonProps) {
  const press = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={onPress}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        style={({ pressed }) => [
          styles.secondary,
          { borderColor: disabled ? color.border : color.accent, opacity: pressed ? opacity.pressed : opacity.full },
        ]}
      >
        {leading}
        <AppText variant="body" weight="bold" tone={disabled ? 'muted' : 'accent'} align="center">
          {label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export interface TextLinkProps extends ButtonProps {
  /** Sits in a line of left-aligned content instead of centered on its own. */
  inline?: boolean;
  /** 'muted' for quiet, rarely used actions (Delete account). */
  tone?: 'accent' | 'muted';
}

export function TextLink({ label, onPress, disabled = false, testID, inline = false, tone = 'accent' }: TextLinkProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      hitSlop={size.hitSlop}
      style={({ pressed }) => [styles.link, inline ? styles.linkInline : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <AppText variant="body" weight="semibold" tone={disabled ? 'muted' : tone} align={inline ? 'left' : 'center'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glow: {
    borderRadius: radius.pill,
    shadowColor: color.energyEnd,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: spacing.sm },
    elevation: spacing.sm,
  },
  primary: {
    minHeight: size.buttonHeight,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  secondary: {
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    backgroundColor: color.glass,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  link: {
    minHeight: size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  linkInline: { alignSelf: 'flex-start', alignItems: 'flex-start', paddingHorizontal: 0 },
});
