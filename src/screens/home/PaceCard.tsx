// A one-time card after the user's 3rd day with a log (Lose and Gain only):
// "Set your target weight and pace." Dismissed means gone for good.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function PaceCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Card testID="pace-card" accent={color.gold}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name="speedometer" tint={color.gold} />
        </View>
        <AppText variant="bodyLarge" weight="extrabold" style={styles.flex}>
          {copy.pace.card}
        </AppText>
      </View>
      <View style={styles.actions}>
        <SecondaryButton testID="pace-card-open" label={copy.pace.cardAction} onPress={() => router.push('/settings/plan')} />
        <TextLink testID="pace-card-dismiss" label={copy.pace.cardDismiss} onPress={onDismiss} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.proteinSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xs },
});
