// Two cards side by side to pick between, each with a small sample of what it
// changes, and a line under them about the one that's on. Settings uses it for
// the look of the app and for how the app talks.

import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

interface Props<Value extends string> {
  testID: string;
  label: string;
  values: readonly Value[];
  names: Record<Value, string>;
  hints: Record<Value, string>;
  chosen: Value;
  onPick: (value: Value) => void;
  sample: (value: Value) => ReactNode;
}

export function ChoicePair<Value extends string>({ testID, label, values, names, hints, chosen, onPick, sample }: Props<Value>) {
  return (
    <View style={styles.wrap} testID={testID}>
      <AppText variant="small" weight="semibold">
        {label}
      </AppText>
      <View style={styles.row} accessibilityRole="radiogroup">
        {values.map((value) => {
          const selected = value === chosen;
          return (
            <Pressable
              key={value}
              testID={`${testID}-${value}`}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              aria-checked={selected}
              accessibilityLabel={names[value]}
              accessibilityHint={hints[value]}
              onPress={() => {
                if (selected) return;
                playHaptic('select');
                onPick(value);
              }}
              style={({ pressed }) => [styles.choice, selected ? styles.on : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <View style={styles.sample} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {sample(value)}
              </View>
              <AppText variant="small" weight="semibold" align="center">
                {names[value]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" tone="secondary" testID={`${testID}-hint`}>
        {hints[chosen]}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  choice: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.sm,
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  on: { backgroundColor: color.chosen, borderColor: color.borderGold },
  sample: { flex: 1 },
}));
