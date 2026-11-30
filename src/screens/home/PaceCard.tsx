// A one-time card after the user's 3rd day with a log (Lose and Gain only):
// "Set your target weight and pace." Dismissed means gone for good.

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function PaceCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <View style={styles.card} testID="pace-card">
      <AppText variant="bodyLarge" weight="semibold">
        {copy.pace.card}
      </AppText>
      <View style={styles.actions}>
        <SecondaryButton testID="pace-card-open" label={copy.pace.cardAction} onPress={() => router.push('/settings/plan')} />
        <TextLink testID="pace-card-dismiss" label={copy.pace.cardDismiss} onPress={onDismiss} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surfaceRaised,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
