import { Pressable, StyleSheet, View } from 'react-native';

import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';

export interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string; icon?: IconName }[];
  value: T | null;
  onChange: (value: T) => void;
  testID?: string;
}

export function Segmented<T extends string>({ options, value, onChange, testID }: SegmentedProps<T>) {
  return (
    <View style={styles.row} testID={testID} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              { borderColor: selected ? color.accent : color.border, backgroundColor: selected ? color.accentSoft : color.surface },
            ]}
          >
            {option.icon ? <Icon name={option.icon} tint={selected ? color.accent : color.textMuted} /> : null}
            <AppText variant="small" weight={selected ? 'extrabold' : 'semibold'} tone={selected ? 'default' : 'muted'} align="center">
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
