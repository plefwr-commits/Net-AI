import { Pressable, StyleSheet, View } from 'react-native';

import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (value: T) => void;
  testID?: string;
  /** Wrap into this many columns (for long labels on small phones); one row when left out. */
  columns?: 2;
}

export function Segmented<T extends string>({ options, value, onChange, testID, columns }: SegmentedProps<T>) {
  // Four or more in one row: a size smaller and tighter, so "Breakfast" fits a small phone.
  const tight = !columns && options.length >= 4;
  return (
    <View style={[styles.row, columns ? styles.wrap : null]} testID={testID} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              columns ? styles.half : null,
              tight ? styles.tight : null,
              { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface },
            ]}
          >
            {option.icon ? <Icon name={option.icon} tint={selected ? color.accent : color.textMuted} /> : null}
            <AppText variant={tight ? 'caption' : 'small'} weight={selected ? 'extrabold' : 'semibold'} tone={selected ? 'default' : 'muted'} align="center">
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexWrap: 'wrap' },
  half: { flexBasis: '40%' },
  tight: { paddingHorizontal: spacing.xs },
  segment: {
    flex: 1,
    minHeight: size.segmentHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
