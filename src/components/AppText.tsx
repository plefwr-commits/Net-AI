import type { ReactNode } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

import { color, fontSize, fontWeight, lineHeight } from '@/theme/tokens.ts';

export type TextVariant = keyof typeof fontSize;
export type TextTone = 'default' | 'muted' | 'accent' | 'onPrimary';

const toneColor: Record<TextTone, string> = {
  default: color.text,
  muted: color.textMuted,
  accent: color.accent,
  onPrimary: color.onPrimary,
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: keyof typeof fontWeight;
  align?: 'left' | 'center' | 'right';
  children: ReactNode;
}

export function AppText({ variant = 'body', tone = 'default', weight = 'regular', align, style, children, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        { fontSize: fontSize[variant], lineHeight: lineHeight[variant], color: toneColor[tone], fontWeight: fontWeight[weight] },
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { includeFontPadding: false },
});
