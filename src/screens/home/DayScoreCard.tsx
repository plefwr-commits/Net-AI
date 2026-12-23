// Home's day score card (Stage 19). Mornings (before noon), yesterday's recap
// waits here with its score and tier; once today has a meal, it's today's
// score, live, climbing with every log. Tap for the full recap.

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { DayScore } from '@core/dayScore.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

/** Before this (app minutes), yesterday's recap shows instead of today's score. */
export const YESTERDAY_UNTIL_MINUTES = 12 * 60;

export function DayScoreCard({ day, yesterday }: { day: DayScore; yesterday: boolean }) {
  return (
    <Pressable
      testID="day-score-card"
      accessibilityRole="button"
      accessibilityHint={copy.dayRecap.card.tapToSee}
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/recap', params: { date: day.date } });
      }}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <View style={[styles.score, day.score >= 75 ? styles.scoreHigh : null]}>
        <RollingNumber variant="title" weight="bold" tone={day.score >= 75 ? 'accent' : 'default'} value={day.score} testID="day-score-value" />
      </View>
      <View style={styles.text}>
        <AppText variant="caption" weight="semibold" tone="secondary">
          {yesterday ? copy.dayRecap.card.yesterday : copy.dayRecap.card.today}
        </AppText>
        <AppText weight="semibold" testID="day-score-tier">
          {copy.dayRecap.tiers[day.tier]}
        </AppText>
        <AppText variant="small" tone="secondary">
          {copy.dayRecap.card.tapToSee}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + spacing.xxs,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  pressed: { backgroundColor: color.surfaceRaised },
  score: { width: size.chefTimer / 2, height: size.chefTimer / 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceRaised },
  scoreHigh: { backgroundColor: color.accentFaint },
  text: { flex: 1, gap: spacing.xxs },
}));
