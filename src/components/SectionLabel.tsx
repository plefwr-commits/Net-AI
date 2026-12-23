// What a group of things is called, over the group. Section keeps the label, its
// line and the group at the same distances on every screen.

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

import { AppText } from './AppText.tsx';

export function SectionLabel({ children }: { children: string }) {
  return (
    <AppText variant="bodyLarge" weight="semibold" accessibilityRole="header">
      {children}
    </AppText>
  );
}

export function Section({ title, line, children, testID }: { title: string; line?: string | null; children: ReactNode; testID?: string }) {
  return (
    <View style={styles.section} testID={testID}>
      <View style={styles.head}>
        <SectionLabel>{title}</SectionLabel>
        {line ? (
          <AppText variant="small" tone="secondary">
            {line}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = sheet(() => ({
  section: { gap: spacing.md },
  head: { gap: spacing.xxs },
}));
