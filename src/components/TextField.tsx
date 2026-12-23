// The one text field. It's drawn in the app's own typeface (a plain TextInput
// falls back to the phone's), on the same white with the same quiet edge, and
// the edge turns gold while you type.

import { type ComponentRef, type Ref, useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { color, fontFamily, fontSize, letterSpacing, radius, size, spacing } from '@/theme/tokens.ts';

export type TextFieldRef = ComponentRef<typeof TextInput>;

export interface TextFieldProps extends Omit<TextInputProps, 'ref'> {
  /** Round, to sit next to a round button (a message to the coach, a link to paste). */
  round?: boolean;
  /** Several lines: starts tall, text at the top. */
  tall?: boolean;
  /** A name: bigger and bolder. */
  strong?: boolean;
  /** A code, spelled out letter by letter in the middle. */
  code?: boolean;
  ref?: Ref<TextFieldRef>;
}

export function TextField({ round = false, tall = false, strong = false, code = false, onFocus, onBlur, style, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={color.textMuted}
      selectionColor={color.accent}
      cursorColor={color.accent}
      multiline={tall}
      textAlignVertical={tall ? 'top' : 'center'}
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[styles.field, round ? styles.round : null, tall ? styles.tall : null, strong || code ? styles.strong : null, code ? (rest.value ? styles.letters : styles.middle) : null, focused ? styles.focused : null, style]}
    />
  );
}

const styles = sheet(() => ({
  field: {
    minHeight: size.inputHeight,
    minWidth: 0,
    borderRadius: radius.md,
    borderWidth: size.hairline,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.body,
    letterSpacing: letterSpacing.normal,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  round: { flex: 1, minHeight: size.touchMin, borderRadius: radius.pill },
  tall: { minHeight: size.fieldTall, paddingVertical: spacing.md },
  strong: { minHeight: size.buttonHeight, fontFamily: fontFamily.bold, fontSize: fontSize.bodyLarge },
  letters: { fontSize: fontSize.title, letterSpacing: spacing.sm, textAlign: 'center' },
  middle: { textAlign: 'center' },
  focused: { borderColor: color.accent },
}));
