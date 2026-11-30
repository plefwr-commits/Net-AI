// ONE amber PrimaryButton per screen. Every other action is a SecondaryButton
// (mint outline) or a TextLink.

import { Pressable, StyleSheet } from 'react-native';

import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shown instead of the label while busy (the button stays pressable-disabled). */
  busyLabel?: string;
  busy?: boolean;
  testID?: string;
}

export function PrimaryButton({ label, onPress, disabled = false, busy = false, busyLabel, testID }: ButtonProps) {
  const inactive = disabled || busy;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        { backgroundColor: inactive ? color.primaryDisabled : pressed ? color.primaryPressed : color.primary },
      ]}
    >
      <AppText variant="bodyLarge" weight="semibold" tone="onPrimary" align="center">
        {busy && busyLabel ? busyLabel : label}
      </AppText>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, disabled = false, testID }: ButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondary,
        { borderColor: disabled ? color.textMuted : color.accent, opacity: pressed ? opacity.pressed : opacity.full },
      ]}
    >
      <AppText variant="body" weight="semibold" tone={disabled ? 'muted' : 'accent'} align="center">
        {label}
      </AppText>
    </Pressable>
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
      disabled={disabled}
      onPress={onPress}
      hitSlop={size.hitSlop}
      style={({ pressed }) => [styles.link, inline ? styles.linkInline : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <AppText variant="body" weight="medium" tone={disabled ? 'muted' : tone} align={inline ? 'left' : 'center'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: {
    minHeight: size.buttonHeight,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  secondary: {
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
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
