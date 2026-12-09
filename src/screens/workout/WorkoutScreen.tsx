// Power Up (Stage 10 name for logging a workout): what, how long, how hard. The estimate and what it adds to
// today's max update as each choice changes. One amber button: "Log workout".
// No AI: the burn comes from MET values (core/workouts.ts).

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { wouldBeat } from '@core/distanceBests.ts';
import { mergeLocal } from '@core/homeSnapshot.ts';
import { caloriesMode } from '@core/nutrition.ts';
import { burnFromMet, NOTE_MAX, parseWorkoutParts, usableMinutes, type WorkoutPart } from '@core/workoutText.ts';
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
import { useHomeData } from '@/home/homeData.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { deviceTimeZone } from '@/lib/time.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, fontFamily, fontSize, opacity, radius, size, spacing } from '@/theme/tokens.ts';
import { ACTIVITY_ICON } from '@/workouts/activityIcons.ts';
import { logWorkout } from '@/workouts/workoutActions.ts';

const MINUTE_CHOICES = [15, 30, 45, 60, 90] as const;
const DEFAULT_MINUTES = '30';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

function ReadChip({ text, testID }: { text: string; testID?: string }) {
  return (
    <View style={styles.readChip} testID={testID}>
      <AppText variant="small" weight="extrabold" tone="energy">
        {text}
      </AppText>
    </View>
  );
}

export function WorkoutScreen() {
  const profile = useProfile();
  // Stage 48: the muscle streak's "Log a strength workout" opens with strength picked.
  const params = useLocalSearchParams<{ activity?: string }>();
  const [activity, setActivity] = useState<WorkoutActivity>(() =>
    WORKOUT_ACTIVITIES.includes(params.activity as WorkoutActivity) ? (params.activity as WorkoutActivity) : 'walk',
  );
  const [intensity, setIntensity] = useState<Intensity>('moderate');
  const [minutesText, setMinutesText] = useState(DEFAULT_MINUTES);
  // Stage 12: pick it from tiles, or describe it in your own words.
  const [how, setHow] = useState<'pick' | 'describe'>('pick');
  const [text, setText] = useState('');
  const data = useHomeData();
  const ops = useOutboxOps();

  if (!profile) return <Redirect href="/" />;

  const typedMinutes = /^\d+$/.test(minutesText) && isValidMinutes(Number(minutesText)) ? Number(minutesText) : null;
  // Stage 14: a description may hold more than one activity, each with its own time and MET.
  const parts = how === 'describe' && text.trim().length >= 3 ? parseWorkoutParts(text) : null;
  const parsed = parts?.length === 1 ? parts[0] : null;
  const multi = parts !== null && parts.length > 1 ? parts : null;
  const minutes = multi
    ? multi.reduce((sum, p) => sum + (usableMinutes(p.minutes) ?? 0), 0)
    : how === 'describe'
      ? (usableMinutes(parsed?.minutes ?? null) ?? typedMinutes)
      : typedMinutes;
  const valid = minutes !== null && (how === 'pick' || parts !== null);
  const burn =
    minutes === null
      ? null
      : multi
        ? multi.reduce(
            (sum, p) => {
              const b = burnFromMet(p.met, profile.weightKg, usableMinutes(p.minutes) ?? 0);
              return { low: sum.low + b.low, high: sum.high + b.high, logged: sum.logged + b.logged };
            },
            { low: 0, high: 0, logged: 0 },
          )
        : how === 'describe'
          ? parsed
            ? burnFromMet(parsed.met, profile.weightKg, minutes)
            : null
          : estimateBurn({ activity, intensity, minutes, weightKg: profile.weightKg });
  const imperial = profile.unitPreference === 'imperial';
  // Stage 13: the pace and distance bests these words would beat, shown as they're typed.
  const history =
    data.server && parts?.some((p) => p.known && p.distanceKm !== null) ? mergeLocal(data.server, ops, deviceTimeZone()).distanceWorkouts : [];
  const beatsFor = (p: WorkoutPart, m: number | null) =>
    p.known && p.distanceKm !== null && m !== null && data.server
      ? wouldBeat(history, { activity: p.activity, distanceKm: p.distanceKm, minutes: m })
      : [];
  const beats = [...new Set(multi ? multi.flatMap((p) => beatsFor(p, usableMinutes(p.minutes))) : parsed ? beatsFor(parsed, minutes) : [])];
  // The time came from the words, so the minutes picker isn't needed.
  const minutesFromText = multi !== null || (how === 'describe' && usableMinutes(parsed?.minutes ?? null) !== null);
  const share = profile.burnShare ?? DEFAULT_BURN_SHARE;
  const bonus = burn ? workoutBonusKcal(burn.logged, share) : 0;
  const mode = caloriesMode(profile.goal);

  function onLog() {
    if (!valid || !profile || minutes === null) return;
    if (multi) {
      // One Power Up per activity, each with its own words.
      const done = multi.map((p) =>
        logWorkout({
          activity: p.activity,
          intensity: p.intensity,
          minutes: usableMinutes(p.minutes) ?? 0,
          weightKg: profile.weightKg,
          met: p.met,
          note: p.text,
          distanceKm: p.distanceKm,
        }),
      );
      if (done.every(Boolean)) goBack();
      return;
    }
    const logged =
      how === 'describe' && parsed
        ? logWorkout({
            activity: parsed.activity,
            intensity: parsed.intensity,
            minutes,
            weightKg: profile.weightKg,
            met: parsed.met,
            note: text,
            distanceKm: parsed.known ? parsed.distanceKm : null,
          })
        : logWorkout({ activity, intensity, minutes, weightKg: profile.weightKg });
    if (logged) goBack();
  }

  return (
    <Screen
      glow="energy"
      footer={
        <>
          <PrimaryButton
            testID="log-workout"
            label={copy.workout.log}
            disabled={!valid}
            onPress={onLog}
            leading={<Icon name="flame" tint={color.onPrimary} />}
          />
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

      <Pressable
        testID="workout-ideas-open"
        accessibilityRole="button"
        onPress={() => router.push('/workout-ideas')}
        style={({ pressed }) => [styles.ideasRow, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="sparkles" tint={color.accent} />
        <View style={styles.ideasText}>
          <AppText weight="extrabold">{copy.workoutIdeas.open}</AppText>
          <AppText variant="small" tone="muted">
            {copy.workoutIdeas.openHint}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.accent} />
      </Pressable>

      <Segmented
        testID="workout-mode"
        options={[
          { value: 'pick', label: copy.workout.modes.pick, icon: 'grid' },
          { value: 'describe', label: copy.workout.modes.describe, icon: 'create-outline' },
        ]}
        value={how}
        onChange={(v) => {
          playHaptic('select');
          setHow(v);
        }}
      />

      {how === 'describe' ? (
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {copy.workout.describeLabel}
          </AppText>
          <TextInput
            testID="workout-describe"
            value={text}
            onChangeText={setText}
            placeholder={copy.workout.describePlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.workout}
            cursorColor={color.workout}
            multiline
            maxLength={NOTE_MAX}
            accessibilityLabel={copy.workout.describeLabel}
            style={styles.describe}
          />
          {text.trim().length === 0 ? (
            <View style={styles.chips}>
              {copy.workout.examples.map((example, i) => (
                <Pressable key={example} testID={`example-${i}`} onPress={() => setText(example)} style={[styles.chip, styles.example]}>
                  <AppText variant="small" weight="semibold" tone="muted">
                    {example}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
          {multi ? (
            <View style={styles.readAs} testID="workout-read-as" accessible accessibilityLiveRegion="polite">
              <AppText variant="caption" weight="semibold" tone="muted">
                {copy.workout.readAsParts(multi.length)}
              </AppText>
              {multi.map((p, i) => (
                <View key={`${p.text}-${i}`} style={styles.part} testID={`workout-part-${i}`}>
                  <View style={styles.readTop}>
                    <View style={[styles.tileIcon, { backgroundColor: color.workoutSoft }]}>
                      <Icon name={ACTIVITY_ICON[p.activity]} tint={color.workout} />
                    </View>
                    <AppText variant="bodyLarge" weight="extrabold" style={styles.flex} testID={`workout-part-${i}-label`}>
                      {p.label}
                    </AppText>
                  </View>
                  <View style={styles.readChips}>
                    <ReadChip text={copy.workout.readMinutes(usableMinutes(p.minutes) ?? 0)} />
                    {p.distanceKm !== null ? <ReadChip text={copy.workout.readDistance(p.distanceKm, imperial)} /> : null}
                    {p.speedKmh !== null ? <ReadChip text={copy.workout.readSpeed(p.speedKmh, imperial)} /> : null}
                    <ReadChip text={copy.workout.readMet(p.met)} />
                  </View>
                </View>
              ))}
              {beats.length > 0 ? (
                <View style={styles.bestBanner} testID="workout-beats">
                  <Icon name="trophy" tint={color.gold} />
                  {beats.map((kind) => (
                    <AppText key={kind} weight="extrabold" tone="gold" testID={`workout-beats-${kind}`}>
                      {copy.workout.wouldBeat[kind]}
                    </AppText>
                  ))}
                </View>
              ) : null}
            </View>
          ) : parsed ? (
            <View style={styles.readAs} testID="workout-read-as" accessible accessibilityLiveRegion="polite">
              <View style={styles.readTop}>
                <View style={[styles.tileIcon, { backgroundColor: color.workoutSoft }]}>
                  <Icon name={ACTIVITY_ICON[parsed.activity]} tint={color.workout} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="caption" weight="semibold" tone="muted">
                    {copy.workout.readAs}
                  </AppText>
                  <AppText variant="bodyLarge" weight="extrabold" testID="workout-read-label">
                    {parsed.label}
                  </AppText>
                </View>
              </View>
              <View style={styles.readChips}>
                {usableMinutes(parsed.minutes) !== null ? <ReadChip text={copy.workout.readMinutes(parsed.minutes!)} /> : null}
                {parsed.distanceKm !== null ? <ReadChip text={copy.workout.readDistance(parsed.distanceKm, imperial)} /> : null}
                {parsed.speedKmh !== null ? <ReadChip text={copy.workout.readSpeed(parsed.speedKmh, imperial)} /> : null}
                <ReadChip text={copy.workout.readMet(parsed.met)} testID="workout-read-met" />
              </View>
              {beats.length > 0 ? (
                <View style={styles.bestBanner} testID="workout-beats">
                  <Icon name="trophy" tint={color.gold} />
                  {beats.map((kind) => (
                    <AppText key={kind} weight="extrabold" tone="gold" testID={`workout-beats-${kind}`}>
                      {copy.workout.wouldBeat[kind]}
                    </AppText>
                  ))}
                </View>
              ) : null}
              {!parsed.known ? (
                <AppText variant="caption" tone="muted" testID="workout-unknown">
                  {copy.workout.unknownHint}
                </AppText>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {how === 'pick' ? (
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
                  aria-checked={selected}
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
      ) : null}

      {minutesFromText ? null : (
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
                  aria-checked={selected}
                  onPress={() => setMinutesText(String(m))}
                  style={[
                    styles.chip,
                    { borderColor: selected ? color.workout : color.border, backgroundColor: selected ? color.workoutSoft : color.surface },
                  ]}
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
          {typedMinutes === null && minutesText.length > 0 ? (
            <AppText variant="caption" tone="muted" testID="minutes-hint">
              {copy.workout.minutesHint(WORKOUT_MINUTES.min, WORKOUT_MINUTES.max)}
            </AppText>
          ) : null}
        </View>
      )}

      {how === 'pick' ? (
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
      ) : null}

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
            {how === 'describe' ? copy.workout.describeCaption : copy.workout.estimateCaption}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ideasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touchMin,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    backgroundColor: color.accentSoft,
    padding: spacing.md,
  },
  ideasText: { flex: 1 },
  header: { gap: spacing.sm },
  group: { gap: spacing.sm },
  flex: { flex: 1 },
  describe: {
    minHeight: size.buttonHeight * 1.6,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.workout,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.bodyLarge,
    padding: spacing.md,
    textAlignVertical: 'top',
  },
  example: { backgroundColor: color.surface },
  readAs: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.workout,
    backgroundColor: color.surfaceRaised,
  },
  readTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  readChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  part: { gap: spacing.sm },
  readChip: {
    height: size.segmentHeight,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.workout,
    backgroundColor: color.workoutSoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  bestBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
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
