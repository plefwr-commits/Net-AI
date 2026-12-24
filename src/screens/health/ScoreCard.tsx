// The health score at the top of the Health hub (Stage 11): a ring that sweeps
// to the score, a bar for each part of it, and the quickest win for this person. Also a
// compact version for Home, which opens the hub. With the feel-good features on,
// the score counts rest, iron, calcium and fiber too, and its one small thing is a tap away.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { WellPart } from '@core/wellScore.ts';

import { AppText } from '@/components/AppText.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { copy } from '@/copy/en-US.ts';
import { type AppScore, SCORE_FROM_DAYS } from '@/health/score.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

/** Where the one small thing is done. */
const GO: Record<WellPart, () => void> = {
  rest: () => router.push('/for-you'),
  nutrients: () => router.push('/nutrients'),
  protein: () => router.push('/ideas'),
  moving: () => router.push('/workout'),
  showingUp: () => router.push('/log'),
};

interface ScoreCardProps {
  score: AppScore;
  /** Something has been logged: before that there is no score to show, only where it begins. */
  started?: boolean;
  /** A new account: days with a meal before its score is fair to show. */
  toGo?: number;
}

export function ScoreCard({ score, started = true, toGo = 0 }: ScoreCardProps) {
  const [how, setHow] = useState(false);
  if (!started || toGo > 0) {
    return (
      <View style={[styles.card, styles.top]} testID="health-score-start">
        <ProteinRing fill={started ? 1 - toGo / SCORE_FROM_DAYS : 0} diameter={size.badge} stroke={size.proteinRingStroke}>
          <Icon name="heart-outline" tint={color.accent} big />
        </ProteinRing>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.health.scoreTitle}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold">
            {started ? copy.health.scoreSoon : copy.health.scoreStart}
          </AppText>
          <AppText variant="small" tone="secondary">
            {started ? copy.health.scoreSoonLine(toGo) : score.startLine}
          </AppText>
        </View>
      </View>
    );
  }
  const { winPart } = score;
  const summary = `${copy.health.scoreTitle}: ${score.score}, ${copy.health.scoreLabels[score.label]}`;
  const face = (
    <>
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
        {score.bars.map(({ key, label, fill }) => (
          <View key={key} style={styles.part} testID={`health-part-${key}`} accessible accessibilityLabel={`${label}: ${Math.round(fill * 100)}%`}>
            <AppText variant="caption" tone="secondary" style={styles.partLabel}>
              {label}
            </AppText>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(3, Math.round(fill * 100))}%` }]} />
            </View>
          </View>
        ))}
      </View>
    </>
  );
  const win = (
    <AppText weight="semibold" style={winPart === null ? null : styles.flex} testID="health-quickest-win">
      {score.win}
    </AppText>
  );
  const more = how ? (
    <AppText variant="small" tone="secondary" testID="health-score-how">
      {score.how}
    </AppText>
  ) : (
    <View style={styles.more}>
      <AppText variant="small" weight="semibold" tone="accent">
        {copy.health.how}
      </AppText>
      <Icon name="chevron-down" tint={color.accent} small />
    </View>
  );
  if (winPart === null) {
    return (
      <Pressable testID="health-score" accessibilityRole="button" accessibilityLabel={summary} onPress={() => setHow(!how)} style={styles.card}>
        {face}
        {win}
        {more}
      </Pressable>
    );
  }
  // The small thing leads somewhere, so it can't sit inside the button that opens "How it works":
  // a screen reader only reaches the outer one.
  return (
    <View style={styles.card}>
      <Pressable testID="health-score" accessibilityRole="button" accessibilityLabel={summary} onPress={() => setHow(!how)} style={styles.face}>
        {face}
      </Pressable>
      <Pressable
        testID="health-win-go"
        accessibilityRole="link"
        accessibilityLabel={score.win}
        onPress={() => {
          playHaptic('select');
          GO[winPart]();
        }}
        style={({ pressed }) => [styles.win, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        {win}
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      <Pressable testID="health-score-more" accessibilityRole="button" accessibilityState={{ expanded: how }} aria-expanded={how} hitSlop={spacing.md} onPress={() => setHow(!how)}>
        {more}
      </Pressable>
    </View>
  );
}

/** Home's peek at the score: one tap to the hub. */
export function ScorePeek({ score, name, onOpen }: { score: AppScore; name: string | null; onOpen: () => void }) {
  return (
    <Pressable
      testID="health-peek"
      accessibilityRole="button"
      accessibilityLabel={`${copy.health.homeTitle(name)}: ${score.score}. ${score.win}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.peek, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <ProteinRing fill={score.score / 100} diameter={Math.round(size.statIcon * 1.6)} stroke={size.levelStroke + 2}>
        <AppText variant="small" weight="semibold" align="center" testID="health-peek-score">
          {String(score.score)}
        </AppText>
      </ProteinRing>
      <View style={styles.flex}>
        <AppText variant="small" weight="semibold">
          {copy.health.homeTitle(name)}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {score.win}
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
  face: { gap: spacing.md },
  parts: { gap: spacing.xs },
  win: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touchMin },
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
