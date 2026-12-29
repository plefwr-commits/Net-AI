// When to stop, on the workout screen and a tap away in the player.

import { View } from 'react-native';

import type { StageGroup } from '@core/stageMoves.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { FoldRow } from '@/components/LinkRow.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, spacing } from '@/theme/tokens.ts';

export function StopSigns({ group, testID }: { group: StageGroup; testID: string }) {
  const t = copy.move;
  return (
    <FoldRow testID={testID} icon="hand-left-outline" title={t.stopTitle} line={t.stopLine}>
      <Card testID={`${testID}-signs`}>
        <AppText weight="semibold">{t.stopAsk[group]}</AppText>
        {t.stops[group].map((line) => (
          <View key={line} style={styles.point}>
            <Icon name="medkit-outline" tint={color.accent} small />
            <AppText style={styles.flex}>{line}</AppText>
          </View>
        ))}
        <AppText weight="semibold">{t.emergency}</AppText>
        <AppText tone="secondary">{t.stopMore[group]}</AppText>
      </Card>
    </FoldRow>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  point: { flexDirection: 'row', gap: spacing.sm },
}));
