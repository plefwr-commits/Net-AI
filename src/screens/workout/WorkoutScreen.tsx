// Power Up (Stage 10 name for logging a workout): what, how long, how hard. The estimate and what it adds to
// today's max update as each choice changes. One amber button: "Log workout".
// No AI: the burn comes from MET values (core/workouts.ts).

import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { caloriesMode } from '@core/nutrition.ts';
import {
  DEFAULT_BURN_SHARE,
  estimateBurn,
  type Intensity,
  INTENSITIES,
  isValidMinutes,
  WORKOUT_ACTIVITIES,
  WORKOUT_MINUTES,
  type WorkoutActivity,
  workoutBonusKcal,
} from '@core/workouts.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Icon } from '@/components/Icon.tsx';
import { NumberField } from '@/components/NumberField.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';

const MINUTE_CHOICES = [15, 30, 45, 60, 90] as const;
const DEFAULT_MINUTES = '30';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function WorkoutScreen() {
  const profile = useProfile();
  const [activity, setActivity] = useState<WorkoutActivity>('walk');
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const [minutesText, setMinutesText] = useState(DEFAULT_MINUTES);

  if (!profile) return <Redirect href="/" />;

  const minutes = Number(minutesText);
  const valid = /^\d+$/.test(minutesText) && isValidMinutes(minutes);
  const burn = valid ? estimateBurn({ activity, intensity, minutes, weightKg: profile.weightKg }) : null;
  const share = profile.burnShare ?? DEFAULT_BURN_SHARE;
  const bonus = burn ? workoutBonusKcal(burn.logged, share) : 0;
  const mode = caloriesMode(profile.goal);

  function onLog() {
    if (!valid || !profile) return;
    const logged = logWorkout({ activity, intensity, minutes, weightKg: profile.weightKg });
    if (logged) goBack();
  }

  return (
    <Screen
      glow="energy"
      footer={
        <>
          <PrimaryButton testID="log-workout" label={copy.workout.log} disabled={!valid} onPress={onLog} leading={<Icon name="flame" tint={color.onPrimary} />} />
          <TextLink label={copy.workout.back} onPress={goBack} />
        </>
      }
    >
      <View style={styles.header}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header">
          {copy.workout.title}
        </AppText>
        <AppText tone="muted">{copy.workout.subtitleShare(share, mode)}</AppText>
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.workout.activityLabel}
        </AppText>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {WORKOUT_ACTIVITIES.map((a) => {
            const selected = a === activity;
            return (
              <Pressable
                key={a}
                testID={`activity-${a}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={copy.workout.activities[a]}
                onPress={() => {
                  if (a !== activity) playHaptic('select');
                  setActivity(a);
                }}
                style={({ pressed }) => [
                  styles.tile,
                  {
                    borderColor: selected ? color.workout : color.border,
                    backgroundColor: selected ? color.surfaceRaised : color.surface,
                    opacity: pressed ? opacity.pressed : opacity.full,
                  },
                ]}
              >
                <View style={[styles.tileIcon, { backgroundColor: selected ? color.workoutSoft : color.surfaceRaised }]}>
                  <Icon name={ACTIVITY_ICON[a]} tint={selected ? color.workout : color.textMuted} />
                </View>
                <AppText variant="small" weight={selected ? 'extrabold' : 'semibold'} tone={selected ? 'default' : 'muted'}>
                  {copy.workout.activities[a]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.workout.minutesLabel}
        </AppText>
        <View style={styles.chips}>
          {MINUTE_CHOICES.map((m) => {
            const selected = minutesText === String(m);
            return (
              <Pressable
                key={m}
                testID={`minutes-${m}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setMinutesText(String(m))}
                style={[styles.chip, { borderColor: selected ? color.workout : color.border, backgroundColor: selected ? color.workoutSoft : color.surface }]}
              >
                <AppText variant="small" weight="extrabold">
                  {String(m)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <NumberField
          testID="workout-minutes"
          value={minutesText}
          onChangeText={setMinutesText}
          placeholder={DEFAULT_MINUTES}
          suffix={copy.workout.minutesUnit}
          accessibilityLabel={copy.workout.minutesLabel}
          maxLength={3}
        />
        {!valid && minutesText.length > 0 ? (
          <AppText variant="caption" tone="muted" testID="minutes-hint">
            {copy.workout.minutesHint(WORKOUT_MINUTES.min, WORKOUT_MINUTES.max)}
          </AppText>
        ) : null}
      </View>

      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {copy.workout.intensityLabel}
        </AppText>
        <Segmented
          testID="intensity"
          options={INTENSITIES.map((i) => ({ value: i, label: copy.workout.intensities[i] }))}
          value={intensity}
          onChange={setIntensity}
        />
        <AppText variant="caption" tone="muted">
          {copy.workout.intensityHints[intensity]}
        </AppText>
      </View>

      {burn ? (
        <View style={styles.estimate} accessible accessibilityLiveRegion="polite" testID="workout-estimate">
          <AppText variant="bodyLarge" weight="extrabold">
            {copy.workout.estimate(burn.low, burn.high)}
          </AppText>
          {bonus > 0 ? (
            <View style={styles.adds}>
              <Icon name="add-circle" tint={color.workout} />
              <RollingNumber
                testID="workout-adds"
                value={bonus}
                durationMs={duration.countUp}
                format={(n) => copy.workout.adds(n, mode)}
                variant="body"
                weight="extrabold"
                tone="energy"
              />
            </View>
          ) : null}
          <AppText variant="caption" tone="muted">
            {copy.workout.estimateCaption}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: size.activityTile,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  tileIcon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flex: 1,
    minWidth: size.minutesChip,
    height: size.segmentHeight,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  estimate: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.workoutSoft,
    backgroundColor: color.surface,
  },
  adds: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
