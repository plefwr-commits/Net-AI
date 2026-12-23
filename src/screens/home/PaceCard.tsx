// A one-time card after the user's 3rd day with a log (Lose and Gain only):
// "Set your target weight and pace." Dismissed means gone for good.

import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { spacing } from '@/theme/tokens.ts';

export function PaceCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Card testID="pace-card">
      <View style={styles.row}>
        <IconTile name="speedometer-outline" />
        <AppText weight="semibold" style={styles.flex}>
          {copy.pace.card}
        </AppText>
      </View>
      <View style={styles.actions}>
        <SecondaryButton testID="pace-card-open" label={copy.pace.cardAction} onPress={() => router.push('/settings/plan')} />
        <TextLink tone="muted" testID="pace-card-dismiss" label={copy.pace.cardDismiss} onPress={onDismiss} />
      </View>
    </Card>
  );
}

const styles = sheet(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + spacing.xxs },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xs },
}));
