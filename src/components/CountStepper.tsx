// A small number to set: fewer, the number, more.

import { Pressable, View } from 'react-native';

import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';

export function CountStepper({
  testID,
  title,
  value,
  valueText,
  min,
  max,
  fewer,
  more,
  onChange,
}: {
  testID: string;
  title: string;
  value: number;
  /** The number as it's read ("28 days"). */
  valueText: string;
  min: number;
  max: number;
  /** What each button does, for a screen reader. */
  fewer: string;
  more: string;
  onChange: (next: number) => void;
}) {
  function step(by: number) {
    const next = Math.min(Math.max(value + by, min), max);
    if (next === value) return;
    playHaptic('select');
    onChange(next);
  }
  return (
    <View style={styles.stepper}>
      <AppText variant="small" weight="semibold" style={styles.flex}>
        {title}
      </AppText>
      <Pressable
        testID={`${testID}-fewer`}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${fewer}`}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        onPress={() => step(-1)}
        style={({ pressed }) => [styles.button, { opacity: value <= min ? opacity.soft : pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="remove" tint={color.text} small />
      </Pressable>
      <AppText weight="semibold" align="center" style={styles.value} testID={`${testID}-value`}>
        {valueText}
      </AppText>
      <Pressable
        testID={`${testID}-more`}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${more}`}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        onPress={() => step(1)}
        style={({ pressed }) => [styles.button, { opacity: value >= max ? opacity.soft : pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="add" tint={color.text} small />
      </Pressable>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  button: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
  },
  value: { minWidth: size.touchMin * 1.5 },
}));
