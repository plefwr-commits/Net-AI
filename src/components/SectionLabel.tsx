// A small uppercase label over a group of things.

import { StyleSheet } from 'react-native';

import { letterSpacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export function SectionLabel({ children }: { children: string }) {
  return (
    <AppText variant="caption" weight="extrabold" tone="muted" style={styles.label} accessibilityRole="header">
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  label: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
});
