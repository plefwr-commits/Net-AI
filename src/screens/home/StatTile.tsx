// A small glowing tile on Home: an icon, a big number and a short label.

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card.tsx';
import { opacity, spacing } from '@/theme/tokens.ts';

export function StatTile({
  icon,
  children,
  accent,
  testID,
  label,
  onPress,
  hint,
}: {
  icon: ReactNode;
  children: ReactNode;
  accent: string;
  testID?: string;
  label: string;
  /** Tiles open the progress screen. */
  onPress?: () => void;
  hint?: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.tile, { opacity: pressed ? opacity.pressed : opacity.full }]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityHint={hint}
      testID={testID}
    >
      <Card style={styles.card} accent={accent}>
        <View style={styles.row}>
          {icon}
          <View style={styles.text}>{children}</View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1 },
  card: { flex: 1, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
