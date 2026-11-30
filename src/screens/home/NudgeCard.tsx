// The under-fueled nudge: one gentle inline card, never full-screen, no guilt.

import { StyleSheet, View } from 'react-native';

import type { UnderfueledNudge } from '@core/underfueled.ts';

import { AppText } from '@/components/AppText.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export function NudgeCard({ nudge }: { nudge: UnderfueledNudge }) {
  return (
    <View style={styles.card} testID="nudge-card" accessibilityRole="text">
      <AppText variant="body">{nudge.when === 'today' ? copy.nudge.today : copy.nudge.yesterday}</AppText>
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
  },
});
