// The health score at the top of the Health hub (Stage 11): a ring that sweeps
// to the score, four habit bars, and the quickest win for this person. Also a
// compact version for Home, which opens the hub.

import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type HealthScore, SCORE_PARTS } from '@core/health.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { copy } from '@/copy/en-US.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export function ScoreCard({ score }: { score: HealthScore }) {
  const [how, setHow] = useState(false);
  return (
    <Pressable
      testID="health-score"
      accessibilityRole="button"
      accessibilityLabel={`${copy.health.scoreTitle}: ${score.score}, ${copy.health.scoreLabels[score.label]}`}
      onPress={() => setHow(!how)}
      style={styles.card}
    >
      <LinearGradient colors={gradient.card} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.top}>
        <ProteinRing fill={score.score / 100} diameter={size.badge} stroke={size.proteinRingStroke} fromEmpty testID="health-score-ring">
          <AppText variant="headline" weight="extrabold" align="center" testID="health-score-value">
            {String(score.score)}
          </AppText>
        </ProteinRing>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="muted">
            {copy.health.scoreTitle}
          </AppText>
          <AppText variant="title" weight="extrabold" tone="gold" testID="health-score-label">
            {copy.health.scoreLabels[score.label]}
          </AppText>
          {SCORE_PARTS.map((part) => (
            <View key={part} style={styles.part} accessible accessibilityLabel={`${copy.health.parts[part]}: ${Math.round(score.parts[part] * 100)}%`}>
              <AppText variant="caption" weight="semibold" style={styles.partLabel}>
                {copy.health.parts[part]}
              </AppText>
              <View style={styles.track}>
                <LinearGradient
                  colors={gradient.protein}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.fill, { width: `${Math.max(3, Math.round(score.parts[part] * 100))}%` }]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>
      <AppText weight="bold" testID="health-quickest-win">
        {copy.health.quickestWin(copy.health.wins[score.quickestWin])}
      </AppText>
      {how ? (
        <AppText variant="small" tone="muted" testID="health-score-how">
          {copy.health.scoreHow}
        </AppText>
      ) : (
        <AppText variant="caption" weight="semibold" tone="accent">
          {copy.health.how} ›
        </AppText>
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
        <AppText variant="small" weight="extrabold" align="center" testID="health-peek-score">
          {String(score.score)}
        </AppText>
      </ProteinRing>
      <View style={styles.flex}>
        <AppText variant="small" weight="extrabold">
          {copy.health.homeTitle(name)}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={2}>
          {copy.health.quickestWin(copy.health.wins[score.quickestWin])}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.xl, borderWidth: size.borderWidth, borderColor: color.gold, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: spacing.xxs },
  part: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  partLabel: { width: size.badge * 0.75 },
  track: { flex: 1, height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  peek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.surface,
  },
});
