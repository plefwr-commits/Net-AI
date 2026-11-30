import { Pressable, StyleSheet, View } from 'react-native';

import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface SegmentedProps<T extends string> {
  options: ReadonlyArray<{ value: T; label: string }>;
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
            <AppText variant="small" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'default' : 'muted'} align="center">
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
