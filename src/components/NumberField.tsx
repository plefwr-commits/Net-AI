import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { color, fontFamily, fontSize, radius, size, spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export interface NumberFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  /** Shown after the number, e.g. "lb". */
  suffix?: string;
  accessibilityLabel: string;
  maxLength?: number;
  decimal?: boolean;
  width?: 'narrow' | 'year' | 'fill';
  testID?: string;
  /** The field lost focus (typing finished). */
  onDone?: () => void;
}

export function NumberField({
  value,
  onChangeText,
  placeholder,
  suffix,
  accessibilityLabel,
  maxLength,
  decimal = false,
  width = 'fill',
  testID,
  onDone,
}: NumberFieldProps) {
  const [focused, setFocused] = useState(false);
  const widthStyle = width === 'narrow' ? styles.narrow : width === 'year' ? styles.year : styles.fill;
  return (
    <View style={[styles.box, widthStyle, { borderColor: focused ? color.accent : color.border }]}>
      <TextInput
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={(text) => onChangeText(text.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, ''))}
        placeholder={placeholder}
        placeholderTextColor={color.textMuted}
        selectionColor={color.accent}
        cursorColor={color.accent}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        inputMode={decimal ? 'decimal' : 'numeric'}
        maxLength={maxLength}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onDone?.();
        }}
        style={styles.input}
      />
      {suffix ? (
        <AppText variant="small" tone="secondary">
          {suffix}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = sheet(() => ({
  box: {
    minHeight: size.inputHeight,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    backgroundColor: color.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  fill: { flex: 1 },
  narrow: { width: size.fieldNarrow },
  year: { width: size.fieldYear },
  input: {
    flex: 1,
    // Lets the input shrink so the unit label always fits inside the box.
    minWidth: 0,
    color: color.text,
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.bodyLarge,
    paddingVertical: spacing.sm,
  },
}));
