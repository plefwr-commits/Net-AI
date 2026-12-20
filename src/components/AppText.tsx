import type { ReactNode } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';

import { color, fontFamily, fontSize, letterSpacing, lineHeight } from '@/theme/tokens.ts';

export type TextVariant = keyof typeof fontSize;
export type TextTone = 'default' | 'secondary' | 'muted' | 'accent' | 'onPrimary' | 'protein' | 'swap' | 'energy' | 'gold' | 'fiber' | 'freeze';

const toneColor: Record<TextTone, string> = {
  default: color.text,
  /** Descriptions under a title. */
  secondary: color.textSecondary,
  /** Disabled and placeholder text, and small labels. */
  muted: color.textMuted,
  accent: color.accent,
  onPrimary: color.onPrimary,
  protein: color.protein,
  swap: color.swap,
  energy: color.energy,
  gold: color.gold,
  fiber: color.fiber,
  freeze: color.freeze,
};

/** Big numbers sit a little tighter, and every number keeps a fixed width so counting never jitters. */
const TIGHT = new Set<TextVariant>(['headline', 'display', 'hero']);
const SNUG = new Set<TextVariant>(['title', 'bodyLarge']);

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: keyof typeof fontFamily;
  align?: 'left' | 'center' | 'right';
  children: ReactNode;
}

export function AppText({ variant = 'body', tone = 'default', weight = 'regular', align, style, children, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        styles.base,
        {
          fontSize: fontSize[variant],
          lineHeight: lineHeight[variant],
          color: toneColor[tone],
          fontFamily: fontFamily[weight],
          letterSpacing: TIGHT.has(variant) ? letterSpacing.tight : SNUG.has(variant) ? letterSpacing.snug : letterSpacing.normal,
        },
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { includeFontPadding: false, fontVariant: ['tabular-nums'] },
});
