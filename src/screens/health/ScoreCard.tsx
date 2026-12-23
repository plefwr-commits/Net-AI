// The health score at the top of the Health hub (Stage 11): a ring that sweeps
// to the score, four habit bars across the card, and the quickest win for this person. Also a
// compact version for Home, which opens the hub.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { type HealthScore, SCORE_PARTS } from '@core/health.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { copy } from '@/copy/en-US.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function ScoreCard({ score, started = true }: { score: HealthScore; /** Something has been logged: before that there is no score to show, only where it begins. */ started?: boolean }) {
  const [how, setHow] = useState(false);
  if (!started) {
    return (
      <View style={[styles.card, styles.top]} testID="health-score-start">
        <ProteinRing fill={0} diameter={size.badge} stroke={size.proteinRingStroke}>
          <Icon name="heart-outline" tint={color.accent} big />
        </ProteinRing>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.health.scoreTitle}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold">
            {copy.health.scoreStart}
          </AppText>
          <AppText variant="small" tone="secondary">
            {copy.health.scoreStartLine}
          </AppText>
        </View>
      </View>
    );
  }
  return (
    <Pressable
      testID="health-score"
      accessibilityRole="button"
      accessibilityLabel={`${copy.health.scoreTitle}: ${score.score}, ${copy.health.scoreLabels[score.label]}`}
      onPress={() => setHow(!how)}
      style={styles.card}
    >
      <View style={styles.top}>
        <ProteinRing fill={score.score / 100} diameter={size.badge} stroke={size.proteinRingStroke} fromEmpty testID="health-score-ring">
          <AppText variant="headline" weight="bold" align="center" testID="health-score-value">
            {String(score.score)}
          </AppText>
        </ProteinRing>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.health.scoreTitle}
          </AppText>
          <AppText variant="title" weight="bold" testID="health-score-label">
            {copy.health.scoreLabels[score.label]}
          </AppText>
        </View>
      </View>
      <View style={styles.parts}>
        {SCORE_PARTS.map((part) => (
          <View key={part} style={styles.part} accessible accessibilityLabel={`${copy.health.parts[part]}: ${Math.round(score.parts[part] * 100)}%`}>
            <AppText variant="caption" tone="secondary" style={styles.partLabel}>
              {copy.health.parts[part]}
            </AppText>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(3, Math.round(score.parts[part] * 100))}%` }]} />
            </View>
          </View>
        ))}
      </View>
      <AppText weight="semibold" testID="health-quickest-win">
        {copy.health.quickestWin(copy.health.wins[score.quickestWin])}
      </AppText>
      {how ? (
        <AppText variant="small" tone="secondary" testID="health-score-how">
          {copy.health.scoreHow}
        </AppText>
      ) : (
        <View style={styles.more}>
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.health.how}
          </AppText>
          <Icon name="chevron-down" tint={color.accent} small />
        </View>
      )}
    </Pressable>
  );
}

/** Home's peek at the score: one tap to the hub. */
export function ScorePeek({ score, name, onOpen }: { score: HealthScore; name: string | null; onOpen: () => void }) {
  return (
    <Pressable
      testID="health-peek"
      accessibilityRole="button"
      accessibilityLabel={`${copy.health.homeTitle(name)}: ${score.score}. ${copy.health.quickestWin(copy.health.wins[score.quickestWin])}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.peek, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <ProteinRing fill={score.score / 100} diameter={size.statIcon * 1.6} stroke={size.levelStroke + 2}>
        <AppText variant="small" weight="semibold" align="center" testID="health-peek-score">
          {String(score.score)}
        </AppText>
      </ProteinRing>
      <View style={styles.flex}>
        <AppText variant="small" weight="semibold">
          {copy.health.homeTitle(name)}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {copy.health.quickestWin(copy.health.wins[score.quickestWin])}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md, padding: spacing.lg + spacing.xs, borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: spacing.xxs },
  more: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  part: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  parts: { gap: spacing.xs },
  partLabel: { width: size.badge },
  track: { flex: 1, height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.protein },
  peek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
}));
