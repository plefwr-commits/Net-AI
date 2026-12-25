import type { ReactNode } from 'react';
import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, fontFamily, fontSize, letterSpacing, lineHeight, readable, readableBig } from '@/theme/tokens.ts';

export type TextVariant = keyof typeof fontSize;
export type TextTone = 'default' | 'secondary' | 'muted' | 'accent' | 'onPrimary' | 'protein' | 'swap' | 'energy' | 'gold' | 'fiber' | 'freeze' | 'onDark' | 'onDarkSoft' | 'onDarkGold';

const toneColor: Record<TextTone, string> = colorMap(() => ({
  default: color.text,
  /** Descriptions under a title. */
  secondary: color.textSecondary,
  /** Small labels and captions. */
  muted: color.textQuiet,
  accent: readable(color.accent),
  onPrimary: color.onPrimary,
  protein: readable(color.protein),
  swap: readable(color.swap),
  energy: readable(color.energy),
  gold: readable(color.gold),
  fiber: readable(color.fiber),
  freeze: readable(color.freeze),
  /** On the watch's dark screen. */
  onDark: color.onDark,
  onDarkSoft: color.onDarkSoft,
  onDarkGold: color.gold,
}));

/** Large text in gold shines a step brighter (see readableBig). */
const bigTone: Partial<Record<TextTone, string>> = colorMap(() => ({
  accent: readableBig(color.accent),
  protein: readableBig(color.protein),
  gold: readableBig(color.gold),
}));

/** Big numbers sit a little tighter, and every number keeps a fixed width so counting never jitters. */
const TIGHT = new Set<TextVariant>(['headline', 'display', 'hero']);
const SNUG = new Set<TextVariant>(['title', 'bodyLarge']);

// No lonely last word: titles share their words evenly between lines, and
// longer text keeps at least two together. Each platform has its own switch
// (the web's is a style React Native's types don't know).
const wrap = (how: 'balance' | 'pretty') => (Platform.OS === 'web' ? ({ textWrap: how } as TextStyle) : null);
const EVEN = wrap('balance');
const PRETTY = wrap('pretty');

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: keyof typeof fontFamily;
  align?: 'left' | 'center' | 'right';
  children: ReactNode;
}

export function AppText({ variant = 'body', tone = 'default', weight = 'regular', align, style, children, ...rest }: AppTextProps) {
  const title = TIGHT.has(variant) || SNUG.has(variant);
  return (
    <Text
      lineBreakStrategyIOS="push-out"
      textBreakStrategy={title ? 'balanced' : 'highQuality'}
      {...rest}
      style={[
        styles.base,
        // Either of these would let a one-line text wrap in a browser.
        rest.numberOfLines === 1 ? null : title ? EVEN : PRETTY,
        {
          fontSize: fontSize[variant],
          lineHeight: lineHeight[variant],
          color: (TIGHT.has(variant) ? bigTone[tone] : undefined) ?? toneColor[tone],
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

const styles = sheet(() => ({
  base: { includeFontPadding: false, fontVariant: ['tabular-nums'] },
}));
