// A custom switch: the platform Switch uses a grey "off" track on iOS, and the
// app has no grey anywhere.

import { Pressable, View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface ToggleProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  detail?: string;
  testID?: string;
}

export function Toggle({ label, value, onChange, detail, testID }: ToggleProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={styles.row}
    >
      <View style={styles.text}>
        <AppText variant="body" weight="medium">
          {label}
        </AppText>
        {detail ? (
          <AppText variant="small" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.track, { backgroundColor: value ? color.accent : color.surfaceHigh }]}>
        <View style={[styles.knob, value ? styles.knobOn : styles.knobOff]} />
      </View>
    </Pressable>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touchMin },
  text: { flex: 1, gap: spacing.xxs },
  track: {
    width: size.toggleWidth,
    height: size.toggleHeight,
    borderRadius: radius.pill,
    justifyContent: 'center',
    paddingHorizontal: size.toggleKnobInset,
  },
  knob: {
    width: size.toggleKnob,
    height: size.toggleKnob,
    borderRadius: radius.pill,
    backgroundColor: color.bright,
    borderWidth: size.hairline,
    borderColor: color.border,
  },
  knobOn: { alignSelf: 'flex-end' },
  knobOff: { alignSelf: 'flex-start' },
}));
