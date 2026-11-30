// The coach line on Home: one true, kind line from the user's own logs, with
// where it came from underneath.

import { StyleSheet, View } from 'react-native';

import type { CoachPick } from '@core/coach.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { coachText } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function CoachLine({ pick }: { pick: CoachPick }) {
  const { line, source } = coachText(pick);
  return (
    <Card accent={color.gold}>
      <View style={styles.row} accessible accessibilityLabel={`${line} ${source}`}>
        <View style={styles.icon}>
          <Icon name="sparkles" tint={color.gold} />
        </View>
        <View style={styles.text}>
          <AppText variant="body" weight="bold" testID="coach-line">
            {line}
          </AppText>
          <AppText variant="caption" weight="semibold" tone="muted" testID="coach-source">
            {source}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.proteinSoft, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
});
