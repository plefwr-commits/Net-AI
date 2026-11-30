// Full-screen moments: a milestone, the weekly recap or the protein win (and,
// in Stage 2, the morning check-in). One per app open; the user taps to close.
// These are the app's biggest rewards: a badge that pops and shines, confetti,
// a ring that closes. With Reduce Motion everything is simply there.

import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { addDays } from '@core/days.ts';
import type { MilestoneKey } from '@core/milestones.ts';
import type { Moment } from '@core/moments.ts';
import type { WeeklyRecap } from '@core/recap.ts';

import { Ambient } from '@/components/Ambient.tsx';
import { AppText, type TextTone } from '@/components/AppText.tsx';
import { Badge } from '@/components/Badge.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { FlameIcon } from '@/components/StreakFlame.tsx';
import { copy, formatNumber } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gradient, gutter, letterSpacing, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface MomentHostProps {
  moment: Moment;
  recap: WeeklyRecap | null;
  onClose: () => void;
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

export function MomentHost({ moment, recap, onClose }: MomentHostProps) {
  useEffect(() => {
    if (moment.type === 'protein_win') playHaptic('proteinWin');
    if (moment.type === 'milestone') playHaptic('milestone');
  }, [moment]);
  const rise = useRise();

  return (
    <Pressable style={styles.scrim} onPress={onClose} testID="moment" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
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
      </Animated.View>
      <AppText variant="caption" weight="semibold" tone="muted" align="center">
        {copy.moments.tapToClose}
      </AppText>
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
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingTop: spacing.lg },
  stat: { flexBasis: '46%', flexGrow: 1, gap: spacing.xs },
});
