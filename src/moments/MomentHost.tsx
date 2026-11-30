// Full-screen moments: a milestone, the weekly recap or the protein win (and,
// in Stage 2, the morning check-in). One per app open; the user taps to close.

import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { addDays } from '@core/days.ts';
import type { Moment } from '@core/moments.ts';
import type { WeeklyRecap } from '@core/recap.ts';

import { AppText } from '@/components/AppText.tsx';
import { ProteinRing } from '@/components/ProteinRing.tsx';
import { copy, formatNumber } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, duration, gutter, opacity, radius, size, spacing } from '@/theme/tokens.ts';

export interface MomentHostProps {
  moment: Moment;
  recap: WeeklyRecap | null;
  onClose: () => void;
}

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${copy.months[m - 1]} ${d}`;
}

export function MomentHost({ moment, recap, onClose }: MomentHostProps) {
  useEffect(() => {
    if (moment.type === 'protein_win') playHaptic('proteinWin');
    if (moment.type === 'milestone') playHaptic('milestone');
  }, [moment]);

  return (
    <Pressable style={styles.scrim} onPress={onClose} testID="moment" accessibilityRole="button" accessibilityHint={copy.moments.tapToClose}>
      <View style={styles.content}>
        {moment.type === 'milestone' ? (
          <>
            <AppText variant="caption" tone="accent" align="center">
              {copy.moments.milestoneEyebrow}
            </AppText>
            <AppText variant="headline" weight="bold" align="center" testID="moment-title">
              {copy.milestones[moment.key].title}
            </AppText>
            <AppText tone="muted" align="center">
              {copy.milestones[moment.key].body}
            </AppText>
          </>
        ) : null}
        {moment.type === 'protein_win' ? <ProteinWin /> : null}
        {moment.type === 'weekly_recap' && recap ? <Recap recap={recap} /> : null}
      </View>
      <AppText variant="caption" tone="muted" align="center">
        {copy.moments.tapToClose}
      </AppText>
    </Pressable>
  );
}

/** The biggest celebration in the app: a ring burst and the line. */
function ProteinWin() {
  const reduceMotion = useReduceMotion();
  const [burst] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) {
      burst.setValue(1);
      return;
    }
    const animation = Animated.timing(burst, {
      toValue: 1,
      duration: duration.proteinBurst,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [burst, reduceMotion]);
  const scale = burst.interpolate({ inputRange: [0, 1], outputRange: [1, size.burstScale] });
  const fade = burst.interpolate({ inputRange: [0, 1], outputRange: [opacity.soft, opacity.none] });
  const ring = { width: size.proteinWinRing, height: size.proteinWinRing };
  return (
    <View style={styles.win}>
      <View style={styles.burstWrap}>
        <Animated.View style={[styles.burst, ring, { opacity: fade, transform: [{ scale }] }]} />
        <ProteinRing fill={1} diameter={size.proteinWinRing} stroke={size.proteinWinRingStroke} />
      </View>
      <AppText variant="headline" weight="bold" align="center" testID="moment-title">
        {copy.protein.winLine}
      </AppText>
    </View>
  );
}

function Recap({ recap }: { recap: WeeklyRecap }) {
  const stats: [string, string][] = [
    [copy.recap.proteinDays, formatNumber(recap.proteinDaysHit)],
    [copy.recap.mealsLogged, formatNumber(recap.mealsLogged)],
    [copy.recap.swapsMade, formatNumber(recap.swapsMade)],
    [copy.recap.currentStreak, copy.streak.days(recap.currentStreak)],
  ];
  return (
    <View style={styles.recap}>
      <AppText variant="headline" weight="bold" align="center" testID="moment-title">
        {copy.recap.title}
      </AppText>
      <AppText tone="muted" align="center">
        {copy.moments.recapRange(shortDate(recap.weekStart), shortDate(addDays(recap.weekStart, 6)))}
      </AppText>
      <View style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <AppText variant="display" weight="bold" align="center">
              {value}
            </AppText>
            <AppText variant="small" tone="muted" align="center">
              {label}
            </AppText>
          </View>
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
    gap: spacing.xl,
  },
  content: { gap: spacing.md, alignItems: 'stretch' },
  win: { alignItems: 'center', gap: spacing.xl },
  burstWrap: { alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute', borderRadius: radius.pill, borderWidth: size.proteinWinRingStroke, borderColor: color.accent },
  recap: { gap: spacing.md },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingTop: spacing.lg },
  stat: {
    flexBasis: '46%',
    flexGrow: 1,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
});
