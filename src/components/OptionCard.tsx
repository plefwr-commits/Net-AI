import { Pressable, View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import type { IconName } from './Icon.tsx';
import { IconTile } from './IconTile.tsx';

export interface OptionCardProps {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
  icon?: IconName;
  /** More than one can be picked. */
  many?: boolean;
}

export function OptionCard({ title, detail, selected, onPress, testID, icon, many = false }: OptionCardProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityState={many ? { checked: selected } : { selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: selected ? color.borderGold : color.border,
          backgroundColor: selected ? color.chosen : color.surface,
          opacity: pressed ? opacity.pressed : opacity.full,
        },
      ]}
    >
      {icon ? (
        <IconTile name={icon} tone={selected ? 'accent' : 'default'} />
      ) : null}
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="semibold">
          {title}
        </AppText>
        {detail ? (
          <AppText variant="small" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.dot, { borderColor: selected ? color.accent : color.borderStrong }]}>
        {selected ? <View style={styles.dotFill} /> : null}
      </View>
    </Pressable>
  );
}

const styles = sheet(() => ({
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
}));
