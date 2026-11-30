// A glass card: a raised gradient surface with a faint glowing edge.

import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

import { color, gradient, radius, size, spacing } from '@/theme/tokens.ts';

export function Card({ children, style, testID, accent }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; accent?: string }) {
  return (
    <View testID={testID} style={[styles.card, accent ? { borderColor: accent } : null, style]}>
      <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
  },
});
