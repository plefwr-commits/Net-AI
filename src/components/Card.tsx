// A card: one flat, calm plane a step lighter than the background, with a
// hairline edge. A raised card (the thing that's ready, done or chosen) is
// lifted by tone, never by a colored border or a glow.

import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function Card({ children, style, testID, raised = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; raised?: boolean }) {
  return <View testID={testID} style={[styles.card, raised ? styles.raised : null, style]}>{children}</View>;
}

const styles = sheet(() => ({
  card: {
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg + spacing.xs,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  raised: { backgroundColor: color.surfaceRaised, borderColor: color.borderStrong },
}));
