// Home's day score card (Stage 19). Mornings (before noon), yesterday's recap
// waits here with its score and tier; once today has a meal, it's today's
// score, live, climbing with every log. Tap for the full recap.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DayScore } from '@core/dayScore.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Before this (app minutes), yesterday's recap shows instead of today's score. */
export const YESTERDAY_UNTIL_MINUTES = 12 * 60;

export function DayScoreCard({ day, yesterday }: { day: DayScore; yesterday: boolean }) {
  return (
    <Pressable
      testID="day-score-card"
      accessibilityRole="button"
      accessibilityHint={copy.dayRecap.card.tapToSee}
      onPress={() => router.push({ pathname: '/recap', params: { date: day.date } })}
      style={({ pressed }) => [styles.card, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={day.score >= 75 ? gradient.flame : gradient.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.score}>
        <RollingNumber variant="title" weight="bold" tone="onPrimary" value={day.score} testID="day-score-value" />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText variant="small" weight="semibold" tone="secondary">
          {yesterday ? copy.dayRecap.card.yesterday : copy.dayRecap.card.today}
        </AppText>
        <AppText weight="semibold" testID="day-score-tier">
          {copy.dayRecap.tiers[day.tier]}
        </AppText>
        <AppText variant="small" tone="protein" weight="semibold">
          {copy.dayRecap.card.tapToSee}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.protein} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  score: { width: size.chefTimer / 2, height: size.chefTimer / 2, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
