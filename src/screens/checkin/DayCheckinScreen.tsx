// The good morning check-in (Stage 23), in four quick steps and a finish:
//   1. How did you sleep? Five moods, each with its own sky.
//   2. How many hours? A row of moons fills as you add them; your sweet spot
//      for your age glows, and a line reacts to every half hour.
//   3. Your charge: a battery fills and counts up, the tier stamps in with a
//      buzz, and your good-sleep streak shows.
//   4. Pick your day: Full, Light or Rest, the recommended one marked, each
//      with its mission (steps, minutes moving, protein, lights out tonight).
//   Then "Your day is set!" with confetti, and Home carries the mission.
// Food never changes with the day. Reduce Motion: no fills or stamps.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import {
  averageSleep,
  chargeFor,
  chargeTier,
  DAY_TYPES,
  type DayType,
  goodSleepStreak,
  type Mission,
  missionFor,
  recommendDay,
  SLEEP_HOURS,
  SLEEP_QUALITIES,
  type SleepQuality,
  sleepNeed,
  sleepVerdict,
  workoutDaysInARow,
} from '@core/dayCheckin.ts';
import { toAppDay } from '@core/days.ts';
import { ageOn } from '@core/eligibility.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { type DayCheckin, saveCheckin, sleepEntries, useCheckins } from '@/checkin/dayCheckin.ts';
import { copy } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;
const MOON_COUNT = 12;
type Step = 'sleep' | 'hours' | 'charge' | 'day' | 'set';
const STEPS: Step[] = ['sleep', 'hours', 'charge', 'day'];

export const MOOD_ICONS: Record<SleepQuality, IconName> = { 1: 'thunderstorm', 2: 'cloudy', 3: 'partly-sunny', 4: 'sunny', 5: 'sparkles' };
export const MOOD_TINTS: Record<SleepQuality, string> = { 1: color.swap, 2: color.swap, 3: color.accent, 4: color.energy, 5: color.gold };
const DAY_ICONS: Record<DayType, IconName> = { full: 'flash', light: 'leaf', rest: 'bed' };
const DAY_COLORS: Record<DayType, readonly [string, string]> = { full: gradient.energy, light: gradient.swap, rest: gradient.protein };

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function DayCheckinScreen() {
  const params = useLocalSearchParams<{ quality?: string }>();
  const profile = useProfile();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const checkins = useCheckins();
  const preset = Number(params.quality);
  const [quality, setQuality] = useState<SleepQuality | null>((SLEEP_QUALITIES as readonly number[]).includes(preset) ? (preset as SleepQuality) : null);
  const [step, setStep] = useState<Step>(quality ? 'hours' : 'sleep');
  const [hours, setHours] = useState<number | null>(null);
  const [dayType, setDayType] = useState<DayType | null>(null);

  if (!profile) return <Redirect href="/" />;
  const app = toAppDay(nowMs, timeZone);
  const today = app.date;
  const age = ageOn(profile.birthDate, today);
  const need = sleepNeed(age);
  const shownHours = hours ?? need.ideal;
  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const charge = quality ? chargeFor(shownHours, quality, need) : 0;
  const workoutDates = [...merged.workoutDays.filter((d) => d.count > 0).map((d) => d.date), ...[...merged.workouts.values()].map((w) => w.date)];
  const recommended = recommendDay({ charge, workoutDaysInARow: workoutDaysInARow(workoutDates, today) });
  const wakeMinutes = app.minutes % 1440;
  const missionOf = (t: DayType): Mission =>
    missionFor({ dayType: t, age, gentle: profile.pregnantOrBreastfeeding, proteinTargetG: state.targets.proteinG, wakeMinutes, sleepIdeal: need.ideal });
  const previous: DayCheckin[] = Object.values(checkins).filter((c) => c.date !== today);
  const entries = [...sleepEntries(Object.fromEntries(previous.map((c) => [c.date, c]))), { date: today, hours: shownHours, quality: quality ?? 3 }];
  const streak = goodSleepStreak(entries, today, need);
  const average = averageSleep(entries, today);
  const index = STEPS.indexOf(step);

  async function lockIn(t: DayType) {
    if (!quality) return;
    playHaptic('stepDone');
    playSound('level');
    await saveCheckin({ date: today, quality, hours: shownHours, dayType: t, wakeMinutes });
    setStep('set');
  }

  const footer =
    step === 'sleep' ? (
      <TextLink testID="gm-not-now" label={copy.goodMorning.notNow} onPress={leave} />
    ) : step === 'hours' ? (
      <>
        <PrimaryButton testID="gm-next" label={copy.goodMorning.next} onPress={() => setStep('charge')} leading={<Icon name="arrow-forward" tint={color.onPrimary} />} />
        <TextLink label={copy.goodMorning.back} onPress={() => setStep('sleep')} />
      </>
    ) : step === 'charge' ? (
      <>
        <PrimaryButton testID="gm-next" label={copy.goodMorning.pickTitle} onPress={() => setStep('day')} leading={<Icon name="arrow-forward" tint={color.onPrimary} />} />
        <TextLink label={copy.goodMorning.back} onPress={() => setStep('hours')} />
      </>
    ) : step === 'day' ? (
      <>
        <PrimaryButton testID="gm-lock" label={copy.goodMorning.lockIn} onPress={() => void lockIn(dayType ?? recommended)} leading={<Icon name="lock-closed" tint={color.onPrimary} />} />
        <TextLink label={copy.goodMorning.back} onPress={() => setStep('charge')} />
      </>
    ) : (
      <>
        <PrimaryButton testID="gm-go" label={copy.goodMorning.letsGo} onPress={leave} leading={<Icon name="rocket" tint={color.onPrimary} />} />
        <TextLink testID="gm-log" label={copy.goodMorning.logBreakfast} onPress={() => router.replace('/log')} />
      </>
    );

  return (
    <Screen glow={step === 'set' || step === 'day' ? 'energy' : quality && quality >= 4 ? 'protein' : 'swap'} footer={footer}>
      {step !== 'set' ? (
        <View style={styles.dots} accessibilityLabel={copy.goodMorning.stepOf(index + 1, STEPS.length)} testID="gm-progress">
          {STEPS.map((s, i) => (
            <View key={s} style={[styles.dot, i <= index && styles.dotOn]} />
          ))}
        </View>
      ) : null}

      {step === 'sleep' ? (
        <SleepStep
          name={profile.displayName ?? null}
          quality={quality}
          onPick={(q) => {
            playHaptic(q >= 4 ? 'stepDone' : 'tick');
            setQuality(q);
            setStep('hours');
          }}
        />
      ) : null}

      {step === 'hours' ? (
        <HoursStep
          hours={shownHours}
          need={need}
          onChange={(h) => {
            playHaptic('tick');
            setHours(Math.max(SLEEP_HOURS.min, Math.min(SLEEP_HOURS.max, h)));
          }}
        />
      ) : null}

      {step === 'charge' && quality ? <ChargeStep charge={charge} streak={streak} average={average} /> : null}

      {step === 'day' ? (
        <View style={styles.block}>
          <AppText variant="headline" weight="extrabold" accessibilityRole="header">
            {copy.goodMorning.pickTitle}
          </AppText>
          <AppText tone="muted">{copy.goodMorning.pickSubtitle}</AppText>
          {DAY_TYPES.map((t) => (
            <DayCard
              key={t}
              type={t}
              mission={missionOf(t)}
              recommended={t === recommended}
              selected={(dayType ?? recommended) === t}
              onPress={() => {
                playHaptic('tick');
                setDayType(t);
              }}
            />
          ))}
        </View>
      ) : null}

      {step === 'set' ? <SetStep mission={missionOf(dayType ?? recommended)} /> : null}
    </Screen>
  );
}

function SleepStep({ name, quality, onPick }: { name: string | null; quality: SleepQuality | null; onPick: (q: SleepQuality) => void }) {
  return (
    <View style={styles.block}>
      <AppText variant="small" weight="extrabold" tone="gold">
        {copy.goodMorning.hello(name)}
      </AppText>
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.goodMorning.sleepQ}
      </AppText>
      <MoodRow quality={quality} onPick={onPick} />
    </View>
  );
}

/** The five moods (also on Home's morning moment). */
export function MoodRow({ quality, onPick }: { quality: SleepQuality | null; onPick: (q: SleepQuality) => void }) {
  return (
    <View style={styles.moods}>
      {SLEEP_QUALITIES.map((q) => (
        <Pressable
          key={q}
          testID={`gm-mood-${q}`}
          accessibilityRole="button"
          accessibilityLabel={copy.goodMorning.moodNames[q - 1]}
          accessibilityState={{ selected: quality === q }}
          aria-selected={quality === q}
          onPress={() => onPick(q)}
          style={({ pressed }) => [styles.mood, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <View style={[styles.moodIcon, { borderColor: MOOD_TINTS[q] }, quality === q && { backgroundColor: MOOD_TINTS[q] }]}>
            <Icon name={MOOD_ICONS[q]} tint={quality === q ? color.onPrimary : MOOD_TINTS[q]} />
          </View>
          <AppText variant="caption" weight="bold" align="center">
            {copy.goodMorning.moodNames[q - 1]}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

function HoursStep({ hours, need, onChange }: { hours: number; need: { min: number; max: number }; onChange: (h: number) => void }) {
  const verdict = sleepVerdict(hours, need);
  return (
    <View style={styles.block}>
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.goodMorning.hoursQ}
      </AppText>
      <View style={styles.hoursRow}>
        <Pressable testID="gm-less" accessibilityRole="button" accessibilityLabel={copy.goodMorning.less} onPress={() => onChange(hours - SLEEP_HOURS.step)} style={styles.stepper}>
          <Icon name="remove" tint={color.accent} />
        </Pressable>
        <View style={styles.hoursValue}>
          <AppText variant="display" weight="extrabold" testID="gm-hours">
            {copy.goodMorning.hoursValue(hours)}
          </AppText>
          <AppText tone="muted">{copy.goodMorning.hoursUnit}</AppText>
        </View>
        <Pressable testID="gm-more" accessibilityRole="button" accessibilityLabel={copy.goodMorning.more} onPress={() => onChange(hours + SLEEP_HOURS.step)} style={styles.stepper}>
          <Icon name="add" tint={color.accent} />
        </Pressable>
      </View>
      <View style={styles.moons} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: MOON_COUNT }, (_, i) => {
          const hour = i + 1;
          const lit = hours >= hour ? 1 : hours >= hour - 0.5 ? 0.5 : 0;
          const inSpot = hour > need.min - 1 && hour <= need.max;
          return (
            <Pressable key={hour} onPress={() => onChange(hour)} style={[styles.moon, inSpot && styles.moonSpot]}>
              <View style={{ opacity: lit === 0 ? opacity.muted : lit === 0.5 ? opacity.pressed : opacity.full }}>
                <Icon name={lit > 0 ? 'moon' : 'moon-outline'} tint={lit > 0 ? color.gold : color.textMuted} small />
              </View>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="small" tone="gold" weight="bold" testID="gm-sweet-spot">
        {copy.goodMorning.sweetSpot(need.min, need.max)}
      </AppText>
      <AppText variant="bodyLarge" weight="extrabold" tone={verdict === 'sweet' ? 'energy' : 'default'} testID="gm-verdict">
        {copy.goodMorning.verdicts[verdict]}
      </AppText>
    </View>
  );
}

function ChargeStep({ charge, streak, average }: { charge: number; streak: number; average: number | null }) {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(reduceMotion ? charge / 100 : 0));
  const [stamp] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const tier = chargeTier(charge);
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.parallel([
      Animated.timing(fill, { toValue: charge / 100, duration: duration.checkinCharge, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.sequence([Animated.delay(duration.checkinStamp), Animated.spring(stamp, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })]),
    ]);
    anim.start();
    const id = setTimeout(() => {
      playHaptic(tier === 'full' || tier === 'high' ? 'stepDone' : 'tick');
      playSound(tier === 'full' ? 'level' : 'quest');
    }, duration.checkinStamp);
    return () => {
      anim.stop();
      clearTimeout(id);
    };
  }, [charge, fill, stamp, reduceMotion, tier]);
  const colors = tier === 'low' ? gradient.protein : tier === 'half' ? gradient.swap : gradient.energy;
  return (
    <View style={[styles.block, styles.center]}>
      <AppText variant="headline" weight="extrabold" accessibilityRole="header">
        {copy.goodMorning.chargeTitle}
      </AppText>
      <View style={styles.batteryRow} accessible accessibilityLabel={`${copy.goodMorning.chargeTitle}: ${copy.goodMorning.chargePercent(charge)}`} testID="gm-charge">
        <View style={styles.battery}>
          <Animated.View style={[styles.batteryFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
            <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
          </Animated.View>
          <View style={styles.batteryLabel} pointerEvents="none">
            <Icon name="flash" tint={color.text} small />
            <RollingNumber variant="title" weight="extrabold" value={charge} from={reduceMotion ? charge : 0} durationMs={duration.checkinCharge} format={(n) => copy.goodMorning.chargePercent(n)} testID="gm-charge-value" />
          </View>
        </View>
        <View style={styles.batteryCap} />
      </View>
      <Animated.View style={[styles.center, styles.gapSm, { opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) }] }]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stamp}>
          <AppText variant="title" weight="extrabold" tone="onPrimary" testID="gm-charge-tier">
            {copy.goodMorning.chargeTiers[tier]}
          </AppText>
        </LinearGradient>
        <AppText weight="bold" align="center">
          {copy.goodMorning.chargeLines[tier]}
        </AppText>
        {streak > 0 ? (
          <View style={styles.pill} testID="gm-streak">
            <Icon name="moon" tint={color.gold} small />
            <AppText variant="small" weight="extrabold" tone="gold">
              {copy.goodMorning.sleepStreak(streak)}
            </AppText>
          </View>
        ) : null}
        {average !== null ? (
          <AppText variant="small" tone="muted" testID="gm-average">
            {copy.goodMorning.sleepAverage(average)}
          </AppText>
        ) : null}
      </Animated.View>
    </View>
  );
}

function MissionLines({ mission }: { mission: Mission }) {
  const rows: [IconName, string][] = [
    ['walk', copy.goodMorning.steps(mission.steps)],
    [mission.moveKind === 'stretch' ? 'body' : 'flash', copy.goodMorning.move(mission.moveMinutes, mission.moveKind)],
    ['barbell', copy.goodMorning.protein(mission.proteinG)],
    ['moon', copy.goodMorning.bedtime(mission.bedtimeMinutes)],
  ];
  return (
    <View style={styles.lines}>
      {rows.map(([icon, text]) => (
        <View key={text} style={styles.line}>
          <Icon name={icon} tint={color.textMuted} small />
          <AppText variant="small" weight="bold">
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function DayCard({ type, mission, recommended, selected, onPress }: { type: DayType; mission: Mission; recommended: boolean; selected: boolean; onPress: () => void }) {
  const day = copy.goodMorning.days[type];
  return (
    <Pressable
      testID={`gm-day-${type}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.dayCard, selected && styles.dayCardOn, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <View style={styles.dayHead}>
        <LinearGradient colors={DAY_COLORS[type]} style={styles.dayIcon}>
          <Icon name={DAY_ICONS[type]} tint={color.onPrimary} />
        </LinearGradient>
        <View style={styles.flex}>
          <AppText variant="bodyLarge" weight="extrabold">
            {day.name}
          </AppText>
          <AppText variant="small" tone="muted">
            {day.line}
          </AppText>
        </View>
        {recommended ? (
          <View style={styles.recommended} testID={`gm-day-${type}-recommended`}>
            <AppText variant="caption" weight="extrabold" tone="gold">
              {copy.goodMorning.recommended}
            </AppText>
          </View>
        ) : null}
      </View>
      {selected ? <MissionLines mission={mission} /> : null}
    </Pressable>
  );
}

function SetStep({ mission }: { mission: Mission }) {
  return (
    <View style={[styles.block, styles.center]} testID="gm-set">
      <Confetti />
      <LinearGradient colors={DAY_COLORS[mission.dayType]} style={styles.setBadge}>
        <Icon name={DAY_ICONS[mission.dayType]} tint={color.onPrimary} big />
      </LinearGradient>
      <AppText variant="headline" weight="extrabold" align="center" accessibilityRole="header">
        {copy.goodMorning.setTitle}
      </AppText>
      <AppText variant="bodyLarge" weight="bold" tone="energy" align="center" testID="gm-set-line">
        {copy.goodMorning.setLines[mission.dayType]}
      </AppText>
      <View style={styles.setCard}>
        <MissionLines mission={mission} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center' },
  gapSm: { gap: spacing.sm },
  block: { gap: spacing.md },
  dots: { flexDirection: 'row', gap: spacing.xs, justifyContent: 'center' },
  dot: { width: spacing.lg, height: spacing.xs, borderRadius: radius.pill, backgroundColor: color.ringTrack },
  dotOn: { backgroundColor: color.accent },
  moods: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  mood: { flex: 1, alignItems: 'center', gap: spacing.xs },
  moodIcon: {
    width: size.checkinMood,
    height: size.checkinMood,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoursRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  hoursValue: { alignItems: 'center', minWidth: size.checkinBatteryHeight },
  stepper: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moons: { flexDirection: 'row', alignSelf: 'stretch' },
  moon: { flex: 1, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  moonSpot: { backgroundColor: color.goldSoft },
  batteryRow: { flexDirection: 'row', alignItems: 'center' },
  battery: {
    width: size.checkinBatteryWidth,
    height: size.checkinBatteryHeight,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth * 2,
    borderColor: color.text,
    padding: spacing.xs,
    overflow: 'hidden',
  },
  batteryFill: { height: '100%', borderRadius: radius.md, overflow: 'hidden' },
  batteryLabel: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  batteryCap: { width: size.checkinBatteryCap, height: size.checkinBatteryHeight / 2.5, borderTopRightRadius: radius.sm, borderBottomRightRadius: radius.sm, backgroundColor: color.text },
  stamp: { borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, backgroundColor: color.goldSoft, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  dayCard: {
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
  dayCardOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  recommended: { borderRadius: radius.pill, backgroundColor: color.goldSoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  lines: { gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  setBadge: { width: size.checkinBatteryHeight, height: size.checkinBatteryHeight, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  setCard: {
    alignSelf: 'stretch',
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: spacing.md,
  },
});
