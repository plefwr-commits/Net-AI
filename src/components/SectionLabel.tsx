// What a group of things is called, over the group. Section keeps the label, its
// line and the group at the same distances on every screen. `mark` sits beside the
// label (an aisle that's done).

import type { ReactNode } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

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

export function Section({ title, line, mark, children, testID, onLayout }: { title: string; line?: string | null; mark?: ReactNode; children: ReactNode; testID?: string; onLayout?: (event: LayoutChangeEvent) => void }) {
  return (
    <View style={styles.section} testID={testID} onLayout={onLayout}>
      <View style={styles.head}>
        <View style={styles.name}>
          <SectionLabel>{title}</SectionLabel>
          {mark}
        </View>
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
  name: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
