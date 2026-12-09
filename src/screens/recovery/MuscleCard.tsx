// Stage 48: the muscle streak. A muscle day is a strength workout and your
// protein on the same day; two in a week (Monday to Sunday) lock the week in,
// and locked weeks in a row are the streak. On Home: the streak with a barbell
// badge that does reps on a muscle day, this week's seven days, what today
// still needs, and a link to log a strength workout. The first muscle day of
// the day pops, buzzes and throws confetti. Before they've lifted lately, those
// it matters most to (40 and up, or on a GLP-1 medicine) see an invite
// instead. On Progress: the last eight weeks.

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { MuscleWeekDay } from '@core/muscle.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useCelebrateOnce } from '@/recovery/celebrate.ts';
import type { MuscleNow } from '@/recovery/recoveryNow.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.muscle;

const letter = (weekday: number) => copy.weekdays[weekday - 1].slice(0, 1);

function dayState(d: MuscleWeekDay): keyof typeof t.dayStates {
  return d.muscle ? 'muscle' : d.lift ? 'lift' : d.protein ? 'protein' : 'none';
}

/** The barbell badge: on a muscle day it does reps (it stays still with Reduce Motion). */
function MuscleBadge({ flexing, locked }: { flexing: boolean; locked: boolean }) {
  const reduceMotion = useReduceMotion();
  const [rep] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!flexing || reduceMotion) {
      rep.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(rep, { toValue: 1, duration: duration.muscleFlex / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(rep, { toValue: 0, duration: duration.muscleFlex / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.delay(duration.muscleFlex),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [flexing, reduceMotion, rep]);
  const lift = rep.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.xs] });
  const scale = rep.interpolate({ inputRange: [0, 1], outputRange: [1, size.muscleFlexScale] });
  return (
    <LinearGradient colors={locked ? gradient.recharged : gradient.muscle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
      <Animated.View style={{ transform: [{ translateY: lift }, { scale }] }} testID={flexing ? 'muscle-flexing' : undefined}>
        <Icon name="barbell" tint={color.onPrimary} big />
      </Animated.View>
    </LinearGradient>
  );
}

/** This week, Monday to Sunday: a full disc for a muscle day, a ring for a lift, a soft egg for protein. */
export function MuscleWeekStrip({ days }: { days: readonly MuscleWeekDay[] }) {
  return (
    <View style={styles.week}>
      {days.map((d) => {
        const state = dayState(d);
        return (
          <View
            key={d.date}
            style={styles.dayCell}
            accessible
            accessibilityLabel={t.dayLabel(copy.weekdays[d.weekday - 1], t.dayStates[state])}
            testID={`muscle-day-${d.date}`}
          >
            {state === 'muscle' ? (
              <LinearGradient colors={gradient.muscle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.day}>
                <Icon name="barbell" tint={color.onPrimary} small />
              </LinearGradient>
            ) : (
              <View
                style={[
                  styles.day,
                  state === 'lift' ? styles.dayLift : state === 'protein' ? styles.dayProtein : styles.dayNone,
                  d.today && state !== 'lift' ? styles.dayToday : null,
                ]}
              >
                {state === 'lift' ? <Icon name="barbell-outline" tint={color.muscle} small /> : null}
                {state === 'protein' ? <Icon name="egg" tint={color.muscle} small /> : null}
              </View>
            )}
            <AppText variant="caption" weight={d.today ? 'extrabold' : 'semibold'} tone={d.today ? 'default' : 'muted'}>
              {letter(d.weekday)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

function logLift() {
  playHaptic('select');
  router.push({ pathname: '/workout', params: { activity: 'strength' } });
}

function todayLine(m: MuscleNow, numbersOff: boolean): string {
  if (m.muscleToday) return t.todayMuscle;
  if (m.liftedToday) return numbersOff ? t.todayLiftedCalm : t.todayLifted(m.proteinToGoG);
  if (m.proteinToday) return t.todayProtein;
  return t.todayNeither;
}

export function MuscleCard({ today, muscle, numbersOff, glp1On }: { today: LocalDate; muscle: MuscleNow; numbersOff: boolean; glp1On: boolean }) {
  const { week } = muscle;
  const justMuscle = useCelebrateOnce('muscle', today, muscle.muscleToday);

  if (muscle.mode === 'invite') {
    return (
      <Card testID="muscle-invite" accent={color.muscle}>
        <View style={styles.top}>
          <MuscleBadge flexing={false} locked={false} />
          <View style={styles.flex}>
            <AppText variant="caption" weight="extrabold" tone="muted">
              {t.kicker.toUpperCase()}
            </AppText>
            <AppText variant="bodyLarge" weight="extrabold">
              {t.inviteTitle}
            </AppText>
          </View>
        </View>
        <AppText variant="small" tone="muted" testID="muscle-invite-body">
          {glp1On ? t.inviteBodyGlp1 : t.inviteBody}
        </AppText>
        <MuscleWeekStrip days={week.days} />
        <AppText variant="small" weight="semibold">
          {t.rule}
        </AppText>
        <TextLink inline testID="muscle-log" label={t.logLift} onPress={logLift} />
      </Card>
    );
  }

  return (
    <Card testID="muscle-card" accent={week.locked ? color.muscleLocked : color.muscle}>
      {justMuscle ? <Confetti /> : null}
      <View style={styles.top}>
        <MuscleBadge flexing={muscle.muscleToday} locked={week.locked} />
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="muted">
            {t.kicker.toUpperCase()}
          </AppText>
          <AppText variant="title" weight="extrabold" tone={muscle.streak > 0 ? 'protein' : 'default'} testID="muscle-streak">
            {muscle.streak > 0 ? t.streak(muscle.streak) : t.streakNone}
          </AppText>
          {muscle.best > muscle.streak ? (
            <AppText variant="caption" weight="semibold" tone="muted" testID="muscle-best">
              {t.best(muscle.best)}
            </AppText>
          ) : null}
        </View>
      </View>
      {justMuscle ? (
        <FadeIn>
          <AppText weight="extrabold" tone="gold" testID="muscle-up">
            {week.locked && week.count === 2 ? t.muscleUpLocked(muscle.streak) : t.muscleUp}
          </AppText>
        </FadeIn>
      ) : null}
      <MuscleWeekStrip days={week.days} />
      <AppText weight="extrabold" tone={week.locked ? 'gold' : 'default'} testID="muscle-week-count">
        {week.locked ? t.locked(week.count) : t.thisWeek(week.count)}
      </AppText>
      <AppText variant="small" tone="muted" testID="muscle-today">
        {todayLine(muscle, numbersOff)}
      </AppText>
      {muscle.liftedToday ? null : <TextLink inline testID="muscle-log" label={t.logLift} onPress={logLift} />}
    </Card>
  );
}

/** Progress: the streak and the last eight weeks, oldest first. */
export function MuscleWeeks({ muscle }: { muscle: MuscleNow }) {
  return (
    <Card testID="muscle-progress" accent={muscle.week.locked ? color.muscleLocked : color.muscle}>
      <View style={styles.top}>
        <MuscleBadge flexing={false} locked={muscle.week.locked} />
        <View style={styles.flex}>
          <AppText variant="title" weight="extrabold" tone={muscle.streak > 0 ? 'protein' : 'default'} testID="muscle-progress-streak">
            {muscle.streak > 0 ? t.streak(muscle.streak) : t.streakNone}
          </AppText>
          {muscle.best > 0 ? (
            <AppText variant="caption" weight="semibold" tone="muted">
              {t.best(muscle.best)}
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.weeks}>
        {muscle.recent.map((w) => {
          const [, month, day] = w.start.split('-').map(Number);
          const label = `${copy.months[month - 1]} ${day}`;
          return (
            <View key={w.start} style={styles.weekCell} accessible accessibilityLabel={t.progressWeek(label, w.locked)} testID={`muscle-week-${w.start}`}>
              {w.locked ? (
                <LinearGradient colors={gradient.recharged} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.weekDot}>
                  <Icon name="checkmark" tint={color.onPrimary} small />
                </LinearGradient>
              ) : (
                <View style={[styles.weekDot, styles.dayNone, w.current ? styles.dayToday : null]} />
              )}
            </View>
          );
        })}
      </View>
      <AppText variant="small" tone="muted">
        {t.rule}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  badge: { width: size.muscleBadge, height: size.muscleBadge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCell: { alignItems: 'center', gap: spacing.xxs },
  day: { width: size.muscleDay, height: size.muscleDay, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dayLift: { borderWidth: size.rechargeRim, borderColor: color.muscle },
  dayProtein: { backgroundColor: color.muscleSoft },
  dayNone: { backgroundColor: color.muscleTrack },
  dayToday: { borderWidth: size.rechargeRim, borderColor: color.text },
  weeks: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCell: { alignItems: 'center' },
  weekDot: { width: size.muscleWeekDot, height: size.muscleWeekDot, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
