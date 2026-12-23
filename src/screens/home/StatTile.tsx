// A small tile on Home: an icon, a big number and a short label.

import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/Card.tsx';
import { sheet } from '@/theme/sheet.ts';
import { opacity, spacing } from '@/theme/tokens.ts';

export function StatTile({
  icon,
  children,
  raised = false,
  testID,
  label,
  onPress,
  hint,
}: {
  icon: ReactNode;
  children: ReactNode;
  /** Lifted when it's lit (a streak that's going). */
  raised?: boolean;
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
      <Card style={styles.card} raised={raised}>
        <View style={styles.row}>
          {icon}
          <View style={styles.text}>{children}</View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = sheet(() => ({
  tile: { flex: 1 },
  card: { flex: 1, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
}));
