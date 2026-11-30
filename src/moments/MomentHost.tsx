// Full-screen moments: a milestone, the weekly recap or the protein win (and,
// in Stage 2, the morning check-in). One per app open; the user taps to close.
// These are the app's biggest rewards: a badge that pops and shines, confetti,
// a ring that closes. With Reduce Motion everything is simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { addDays } from '@core/days.ts';
import type { YesterdayLine } from '@core/checkin.ts';
import type { MilestoneKey } from '@core/milestones.ts';
import type { Moment } from '@core/moments.ts';
import type { WeeklyRecap } from '@core/recap.ts';

import { track } from '@/analytics/index.ts';
import { Ambient } from '@/components/Ambient.tsx';
import { AppText, type TextTone } from '@/components/AppText.tsx';
import { Badge } from '@/components/Badge.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { FlameIcon } from '@/components/StreakFlame.tsx';
import { copy, formatGrams, formatNumber } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import type { ShownCheckin } from '@/moments/momentStore.ts';
import { color, duration, gradient, gutter, letterSpacing, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface MomentHostProps {
  moment: Moment;
  recap: WeeklyRecap | null;
  checkin?: ShownCheckin | null;
  onClose: () => void;
  /** The check-in's "Log breakfast". */
  onLogBreakfast?: () => void;
}

const BADGE_ICON: Record<MilestoneKey, IconName> = {
  first_meal: 'restaurant',
  first_protein_hit: 'flash',
  protein_3_in_week: 'trophy',
  first_swap: 'swap-horizontal',
  swaps_10: 'repeat',
  meals_50: 'ribbon',
  streak_7: 'flame',
  streak_30: 'medal',
};

/** Protein and streak badges wear the protein colors; swaps wear aqua; the rest, energy. */
function badgeColors(key: MilestoneKey): readonly [string, string] {
  if (key === 'first_protein_hit' || key === 'protein_3_in_week' || key === 'streak_7' || key === 'streak_30') return gradient.protein;
  if (key === 'first_swap' || key === 'swaps_10') return gradient.swap;
  return gradient.energy;
}

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${copy.months[m - 1]} ${d}`;
}

/** Content rises into place, a beat after the backdrop. */
function useRise() {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      t.setValue(1);
      return;
    }
    const rise = Animated.timing(t, { toValue: 1, duration: duration.slow, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    rise.start();
    return () => rise.stop();
  }, [reduceMotion, t]);
  return { opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [spacing.xl, 0] }) }] };
}

export function MomentHost({ moment, recap, checkin = null, onClose, onLogBreakfast }: MomentHostProps) {
  useEffect(() => {
    if (moment.type === 'protein_win') playHaptic('proteinWin');
    if (moment.type === 'milestone') playHaptic('milestone');
  }, [moment]);
  const rise = useRise();
  const isCheckin = moment.type === 'checkin' && checkin !== null;
  const dismiss = () => {
    if (isCheckin) track('checkin_dismissed');
    onClose();
  };

  return (
    <Pressable style={styles.scrim} onPress={dismiss} testID="moment" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
      <Ambient tone={moment.type === 'protein_win' ? 'protein' : moment.type === 'weekly_recap' ? 'swap' : 'energy'} />
      <Confetti play={moment.type === 'protein_win' || moment.type === 'milestone'} delayMs={duration.stagger} />
      <Animated.View style={[styles.content, rise]}>
        {moment.type === 'milestone' ? (
          <View style={styles.center}>
            <Badge icon={BADGE_ICON[moment.key]} colors={badgeColors(moment.key)} />
            <AppText variant="small" weight="extrabold" tone="gold" align="center" style={styles.eyebrow}>
              {copy.moments.milestoneEyebrow}
            </AppText>
            <AppText variant="headline" weight="extrabold" align="center" testID="moment-title">
              {copy.milestones[moment.key].title}
            </AppText>
            <AppText variant="bodyLarge" tone="muted" align="center">
              {copy.milestones[moment.key].body}
            </AppText>
          </View>
        ) : null}
        {moment.type === 'protein_win' ? <ProteinWin /> : null}
        {moment.type === 'weekly_recap' && recap ? <Recap recap={recap} /> : null}
        {isCheckin && checkin ? (
          <CheckIn
            checkin={checkin}
            onLog={() => {
              track('checkin_log_tapped');
              (onLogBreakfast ?? onClose)();
            }}
            onNotNow={dismiss}
          />
        ) : null}
      </Animated.View>
      {isCheckin ? null : (
        <AppText variant="caption" weight="semibold" tone="muted" align="center">
          {copy.moments.tapToClose}
        </AppText>
      )}
    </Pressable>
  );
}

/** The biggest celebration in the app: the ring closes with a glow and confetti flies. */
function ProteinWin() {
  return (
    <View style={styles.center}>
      <View style={styles.winRing}>
        <ProteinRing fill={1} fromEmpty diameter={size.proteinWinRing} stroke={size.proteinWinRingStroke}>
          <Icon name="flash" tint={color.gold} big />
        </ProteinRing>
      </View>
      <AppText variant="headline" weight="extrabold" tone="protein" align="center" testID="moment-title">
        {copy.protein.winLine}
      </AppText>
    </View>
  );
}

function yesterdayText(line: YesterdayLine): string {
  switch (line.kind) {
    case 'light':
      return copy.checkin.light;
    case 'protein':
      return copy.checkin.protein(line.grams);
    case 'meals':
      return copy.checkin.meals(line.meals, line.streak);
    case 'fresh':
      return copy.checkin.fresh;
  }
}

/** The morning check-in: readable in under 20 seconds, in three parts that appear in turn. */
function CheckIn({ checkin, onLog, onNotNow }: { checkin: ShownCheckin; onLog: () => void; onNotNow: () => void }) {
  const { targets, streak } = checkin;
  return (
    <View style={styles.checkin}>
      <FadeIn>
        <View style={styles.checkinTop}>
          <AppText variant="small" weight="extrabold" tone="energy" style={styles.eyebrow}>
            {copy.checkin.eyebrow}
          </AppText>
          <AppText variant="title" weight="extrabold" testID="moment-title">
            {yesterdayText(checkin.content.yesterday)}
          </AppText>
        </View>
      </FadeIn>
      <FadeIn delayMs={duration.stagger}>
        <Card accent={color.accentSoft}>
          <AppText variant="small" weight="extrabold" tone="muted" style={styles.eyebrow}>
            {copy.checkin.today}
          </AppText>
          <View style={styles.todayRow} testID="checkin-today">
            <View style={styles.flex}>
              <AppText variant="title" weight="extrabold" tone="energy">
                {formatNumber(targets.calories)}
              </AppText>
              <AppText variant="caption" weight="semibold" tone="muted">
                {targets.mode === 'max' ? copy.calories.maxLabel : copy.calories.targetLabel}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="title" weight="extrabold" tone="protein">
                {formatGrams(targets.proteinG)}
              </AppText>
              <AppText variant="caption" weight="semibold" tone="muted">
                {copy.checkin.proteinLabel}
              </AppText>
            </View>
            <View style={styles.streak}>
              <FlameIcon lit={streak > 0} />
              <View>
                <AppText variant="title" weight="extrabold">
                  {String(streak)}
                </AppText>
                <AppText variant="caption" weight="semibold" tone="muted">
                  {copy.checkin.streakLabel}
                </AppText>
              </View>
            </View>
          </View>
        </Card>
      </FadeIn>
      <FadeIn delayMs={duration.stagger * 2}>
        <View style={styles.checkinActions}>
          <PrimaryButton testID="checkin-log" label={copy.checkin.logBreakfast} leading={<Icon name="camera" tint={color.onPrimary} />} onPress={onLog} />
          <TextLink testID="checkin-not-now" label={copy.checkin.notNow} onPress={onNotNow} />
        </View>
      </FadeIn>
    </View>
  );
}

function Recap({ recap }: { recap: WeeklyRecap }) {
  const stats: { label: string; value: string; tone: TextTone; icon: ReactNode; accent: string }[] = [
    { label: copy.recap.proteinDays, value: formatNumber(recap.proteinDaysHit), tone: 'protein', icon: <Icon name="flash" tint={color.protein} />, accent: color.protein },
    { label: copy.recap.mealsLogged, value: formatNumber(recap.mealsLogged), tone: 'energy', icon: <Icon name="restaurant" tint={color.energy} />, accent: color.energyEnd },
    { label: copy.recap.swapsMade, value: formatNumber(recap.swapsMade), tone: 'swap', icon: <Icon name="swap-horizontal" tint={color.swap} />, accent: color.swap },
    { label: copy.recap.currentStreak, value: copy.streak.days(recap.currentStreak), tone: 'gold', icon: <FlameIcon lit={recap.currentStreak > 0} />, accent: color.gold },
  ];
  return (
    <View style={styles.recap}>
      <AppText variant="small" weight="extrabold" tone="swap" align="center" style={styles.eyebrow}>
        {copy.moments.recapRange(shortDate(recap.weekStart), shortDate(addDays(recap.weekStart, 6)))}
      </AppText>
      <AppText variant="headline" weight="extrabold" align="center" testID="moment-title">
        {copy.recap.title}
      </AppText>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <Card key={stat.label} style={styles.stat} accent={stat.accent}>
            {stat.icon}
            <AppText variant="headline" weight="extrabold" tone={stat.tone}>
              {stat.value}
            </AppText>
            <AppText variant="small" weight="semibold" tone="muted">
              {stat.label}
            </AppText>
          </Card>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: color.scrim,
    justifyContent: 'center',
    paddingHorizontal: gutter,
    paddingVertical: spacing.huge,
    gap: spacing.xxl,
  },
  content: { alignItems: 'stretch' },
  eyebrow: { textTransform: 'uppercase', letterSpacing: letterSpacing.label },
  center: { alignItems: 'center', gap: spacing.md },
  winRing: {
    borderRadius: radius.pill,
    shadowColor: color.protein,
    shadowOpacity: opacity.soft,
    shadowRadius: size.glowBlur,
    shadowOffset: { width: 0, height: 0 },
    marginBottom: spacing.md,
  },
  recap: { gap: spacing.sm },
  checkin: { gap: spacing.xl },
  checkinTop: { gap: spacing.sm },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xs },
  streak: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  checkinActions: { gap: spacing.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingTop: spacing.lg },
  stat: { flexBasis: '46%', flexGrow: 1, gap: spacing.xs },
});
