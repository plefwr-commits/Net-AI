// The small choices on the dinner page: one of a few, or as many as fit.

import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function Chips<T extends string>({
  testID,
  label,
  options,
  picked,
  many = false,
  onPick,
}: {
  testID: string;
  /** What's being chosen, for a screen reader. */
  label: string;
  options: readonly { value: T; label: string }[];
  picked: readonly T[];
  many?: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <View style={styles.chips} accessibilityRole={many ? undefined : 'radiogroup'} accessibilityLabel={label}>
      {options.map((o) => {
        const on = picked.includes(o.value);
        return (
          <Pressable
            key={o.value}
            testID={`${testID}-${o.value}`}
            accessibilityRole={many ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on }}
            aria-checked={on}
            onPress={() => {
              playHaptic('select');
              onPick(o.value);
            }}
            style={({ pressed }) => [styles.chip, on ? styles.on : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="small" weight="semibold">
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    justifyContent: 'center',
    minHeight: size.touchMin,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  on: { borderColor: color.borderGold, backgroundColor: color.chosen },
}));
