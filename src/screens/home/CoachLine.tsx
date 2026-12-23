// The coach line on Home: one true, kind line from the user's own logs, with
// where it came from underneath.

import { View } from 'react-native';

import type { CoachPick } from '@core/coach.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { coachText } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

export function CoachLine({ pick }: { pick: CoachPick }) {
  const { line, source } = coachText(pick);
  return (
    <Card>
      <View style={styles.row} accessible accessibilityLabel={`${line} ${source}`}>
        <IconTile name="sparkles-outline" tone="accent" />
        <View style={styles.text}>
          <AppText variant="body" weight="semibold" testID="coach-line">
            {line}
          </AppText>
          <AppText variant="caption" tone="muted" testID="coach-source">
            {source}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + spacing.xxs },
  text: { flex: 1, gap: spacing.xxs },
}));
