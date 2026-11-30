// The under-fueled nudge: one gentle inline card, never full-screen, no guilt.

import { StyleSheet, View } from 'react-native';

import type { UnderfueledNudge } from '@core/underfueled.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function NudgeCard({ nudge }: { nudge: UnderfueledNudge }) {
  return (
    <Card testID="nudge-card" accent={color.accentSoft}>
      <View style={styles.row} accessibilityRole="text">
        <View style={styles.icon}>
          <Icon name="restaurant" tint={color.accent} />
        </View>
        <AppText variant="body" weight="semibold" style={styles.flex}>
          {nudge.when === 'today' ? copy.nudge.today : copy.nudge.yesterday}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
