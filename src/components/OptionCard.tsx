import { Pressable, StyleSheet, View } from 'react-native';

import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';

export interface OptionCardProps {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  icon?: IconName;
}

export function OptionCard({ title, detail, selected, onPress, testID, icon }: OptionCardProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: selected ? color.accent : color.border,
          backgroundColor: selected ? color.surfaceRaised : color.surface,
          opacity: pressed ? opacity.pressed : opacity.full,
        },
        selected ? styles.glow : null,
      ]}
    >
      {icon ? (
        <View style={[styles.icon, { backgroundColor: selected ? color.accentSoft : color.surfaceRaised }]}>
          <Icon name={icon} tint={selected ? color.accent : color.textMuted} />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="bold">
          {title}
        </AppText>
        {detail ? (
          <AppText variant="small" tone="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.dot, { borderColor: selected ? color.accent : color.border }]}>
        {selected ? <View style={styles.dotFill} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: size.optionCardMinHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1, gap: spacing.xxs },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  glow: {
    shadowColor: color.accent,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: 0 },
  },
  dot: {
    width: size.iconMd,
    height: size.iconMd,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotFill: {
    width: size.iconSm - spacing.xs,
    height: size.iconSm - spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
});
