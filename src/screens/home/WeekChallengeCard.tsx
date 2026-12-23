// This week's challenge on Home: a glowing orb that fills across the week, the
// challenge, and how far along it is. Done, the orb turns gold with a trophy.

import { View } from 'react-native';

import type { WeekChallenge } from '@core/weekChallenge.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { MiniOrb } from '@/components/MiniOrb.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, size, spacing } from '@/theme/tokens.ts';

export function WeekChallengeCard({ challenge }: { challenge: WeekChallenge }) {
  const title = copy.weekChallenge.titles[challenge.key](challenge.need);
  const progress = copy.weekChallenge.progress(challenge.current, challenge.need);
  return (
    <Card style={styles.card} raised={challenge.done} testID="week-challenge">
      <View style={styles.row} accessible accessibilityLabel={copy.weekChallenge.label(title, progress, challenge.done)}>
        <MiniOrb fill={challenge.progress} hit={challenge.done} diameter={size.weekOrb}>
          {challenge.done ? (
            <Icon name="trophy" tint={color.onPrimary} />
          ) : (
            <AppText variant="small" weight="semibold">
              {progress}
            </AppText>
          )}
        </MiniOrb>
        <View style={styles.text}>
          <AppText variant="caption" weight="semibold" tone="gold">
            {copy.weekChallenge.title}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" testID="week-challenge-title">
            {title}
          </AppText>
          <AppText variant="caption" weight="semibold" tone={challenge.done ? 'gold' : 'muted'} testID="week-challenge-line">
            {challenge.done ? copy.weekChallenge.done : copy.weekChallenge.ends}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  card: { paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  text: { flex: 1, gap: spacing.xxs },
}));
