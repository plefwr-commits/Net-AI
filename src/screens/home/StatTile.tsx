// A small glowing tile on Home: an icon, a big number and a short label.

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card.tsx';
import { spacing } from '@/theme/tokens.ts';

export function StatTile({ icon, children, accent, testID, label }: { icon: ReactNode; children: ReactNode; accent: string; testID?: string; label: string }) {
  return (
    <Card style={styles.tile} accent={accent}>
      <View style={styles.row} accessible accessibilityLabel={label} testID={testID}>
        {icon}
        <View style={styles.text}>{children}</View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
