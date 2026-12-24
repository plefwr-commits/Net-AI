// ONE primary button per screen: a pill of brushed gold that springs under the
// finger. Every other action is a SecondaryButton (white with a gold edge) or a
// TextLink.

import { type ReactNode, useState } from 'react';
import { Animated, Pressable } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Plate, PlateRim } from './Material.tsx';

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
  const [held, setHeld] = useState(false);
  return {
    scale,
    held,
    pressIn: () => {
      setHeld(true);
      if (reduceMotion) return;
      Animated.timing(scale, { toValue: size.pressScale, duration: duration.pressIn, useNativeDriver: true }).start();
    },
    pressOut: () => {
      setHeld(false);
      if (reduceMotion) return;
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }).start();
    },
  };
}

export function PrimaryButton({ label, onPress, disabled = false, busy = false, busyLabel, testID, leading }: ButtonProps) {
  const inactive = disabled || busy;
  const press = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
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
          <>
            <Plate dim={press.held} />
            <PlateRim />
          </>
        )}
        {leading}
        <AppText variant="bodyLarge" weight="semibold" tone={inactive ? 'muted' : 'onPrimary'} align="center">
          {busy && busyLabel ? busyLabel : label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

export function SecondaryButton({ label, onPress, disabled = false, testID, leading, tall = false }: ButtonProps & { /** Beside a primary button, as tall as it is. */ tall?: boolean }) {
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
          tall ? styles.tall : null,
          { backgroundColor: pressed ? color.surfaceRaised : color.surface },
        ]}
      >
        {leading}
        <AppText variant="body" weight="semibold" tone={disabled ? 'muted' : 'default'} align="center">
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
  /** When the label alone doesn't say which thing it acts on. */
  accessibilityLabel?: string;
}

export function TextLink({ label, onPress, disabled = false, testID, inline = false, tone = 'accent', accessibilityLabel }: TextLinkProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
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

const styles = sheet(() => ({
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
  tall: { minHeight: size.buttonHeight },
  secondary: {
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
  },
  link: {
    minHeight: size.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  // Still a full-size target, but it takes a line's worth of room: no hole under the last link in a card.
  // The padding makes up for that when a longer label takes two lines, so it never climbs onto the line above.
  linkInline: { alignSelf: 'flex-start', alignItems: 'flex-start', paddingHorizontal: 0, paddingVertical: spacing.sm, marginVertical: -spacing.sm },
}));
