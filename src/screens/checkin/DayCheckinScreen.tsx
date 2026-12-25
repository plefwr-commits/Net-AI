// The good morning check-in (Stage 23), in four quick steps and a finish:
//   1. How did you sleep? Five moods, each with its own sky.
//   2. How many hours? A row of moons fills as you add them; your sweet spot
//      for your age glows, and a line reacts to every half hour. Stage 26:
//      last night from Apple Health or Health Connect fills it in.
//   3. Your charge: a battery fills and counts up, the tier stamps in with a
//      buzz, and your good-sleep streak shows.
//   4. Pick your day: Full, Light or Rest, the recommended one marked, each
//      with its mission (steps, minutes moving, protein, lights out tonight).
//   Then "Your day is set!" with confetti, and Home carries the mission.
// Food never changes with the day. Reduce Motion: no fills or stamps.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import {
  averageSleep,
  chargeFor,
  checkinStreak,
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
import { stepperHours } from '@core/healthSync.ts';
import { ageOn } from '@core/eligibility.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { type DayCheckin, saveCheckin, sleepEntries, useCheckins } from '@/checkin/dayCheckin.ts';
import { loopOf } from '@/components/loopOf.ts';
import { copy } from '@/copy/en-US.ts';
import { sleepOn, useHealth, useHealthSync } from '@/health/health.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { SleepFromHealth } from '@/screens/health/HealthSync.tsx';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { NightSky } from './NightSky.tsx';

const MINUTE_MS = 60_000;
const MOON_COUNT = 12;
type Step = 'sleep' | 'hours' | 'charge' | 'day' | 'set';
const STEPS: Step[] = ['sleep', 'hours', 'charge', 'day'];

export const MOOD_ICONS: Record<SleepQuality, IconName> = { 1: 'thunderstorm', 2: 'cloudy', 3: 'partly-sunny', 4: 'sunny', 5: 'sparkles' };
/** The same moods, drawn as outlines until one is picked. */
const MOOD_OUTLINES: Record<SleepQuality, IconName> = { 1: 'thunderstorm-outline', 2: 'cloudy-outline', 3: 'partly-sunny-outline', 4: 'sunny-outline', 5: 'sparkles-outline' };
export const MOOD_TINTS: Record<SleepQuality, string> = colorMap(() => ({ 1: color.swap, 2: color.swap, 3: color.accent, 4: color.energy, 5: color.gold }));
const MOOD_SKIES: Record<SleepQuality, readonly [string, string]> = colorMap(() => ({ 1: gradient.flameHot, 2: gradient.swap, 3: gradient.primary, 4: gradient.garden, 5: gradient.flame }));
/** How long a picked mood shows its reaction before the next step. */
const MOOD_HOLD_MS = 900;
const DAY_ICONS: Record<DayType, IconName> = { full: 'flash', light: 'leaf', rest: 'bed' };
const DAY_COLORS: Record<DayType, readonly [string, string]> = colorMap(() => ({ full: gradient.flame, light: gradient.swap, rest: gradient.protein }));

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
  const reduceMotion = useReduceMotion();
  const health = useHealth();
  const app = toAppDay(nowMs, timeZone);
  const today = app.date;
  // Stage 26: last night from Apple Health or Health Connect fills the hours in.
  useHealthSync(today);
  const slept = sleepOn(health, today);

  if (!profile) return <Redirect href="/" />;
  const age = ageOn(profile.birthDate, today);
  const need = sleepNeed(age);
  const shownHours = hours ?? (slept !== null ? stepperHours(slept) : need.ideal);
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
  const streakDays = checkinStreak([...previous.map((c) => c.date), today], today);
  const index = STEPS.indexOf(step);

  async function lockIn(t: DayType) {
    if (!quality) return;
    playHaptic('stepDone');
    playSound('level');
    await saveCheckin({ date: today, quality, hours: shownHours, dayType: t, wakeMinutes });
    setStep('set');
  }

  const footer =
    step === 'sleep' ? undefined : step === 'hours' ? (
      <PrimaryButton testID="gm-next" label={copy.goodMorning.next} onPress={() => setStep('charge')} leading={<Icon name="arrow-forward" tint={color.onPrimary} />} />
    ) : step === 'charge' ? (
      <PrimaryButton testID="gm-next" label={copy.goodMorning.pickTitle} onPress={() => setStep('day')} leading={<Icon name="arrow-forward" tint={color.onPrimary} />} />
    ) : step === 'day' ? (
      <PrimaryButton testID="gm-lock" label={copy.goodMorning.lockIn} onPress={() => void lockIn(dayType ?? recommended)} leading={<Icon name="lock-closed" tint={color.onPrimary} />} />
    ) : (
      <>
        <PrimaryButton testID="gm-go" label={copy.goodMorning.letsGo} onPress={leave} leading={<Icon name="rocket" tint={color.onPrimary} />} />
        <TextLink testID="gm-log" label={copy.goodMorning.logBreakfast} onPress={() => router.replace('/log')} />
      </>
    );

  return (
    <Screen
      // Out on the first question and the last page, one step back in between.
      close={step === 'sleep' || step === 'set' ? leave : undefined}
      back={index > 0 ? () => setStep(STEPS[index - 1]) : undefined}
      leaveID={step === 'sleep' ? 'gm-not-now' : 'gm-back'}
      bar={
        step === 'set' ? null : (
          <View style={styles.dots} accessibilityLabel={copy.goodMorning.stepOf(index + 1, STEPS.length)} testID="gm-progress">
            {STEPS.map((s, i) => (
              <View key={s} style={[styles.dot, i <= index && styles.dotOn]} />
            ))}
          </View>
        )
      }
      footer={footer}
    >

      {step === 'sleep' ? (
        <SleepStep
          name={profile.displayName ?? null}
          quality={quality}
          onPick={(q) => {
            playHaptic(q >= 4 ? 'stepDone' : 'tick');
            if (q >= 4) playSound('quest');
            setQuality(q);
            // The sky reacts first; then on to the hours.
            if (reduceMotion) setStep('hours');
            else setTimeout(() => setStep('hours'), MOOD_HOLD_MS);
          }}
        />
      ) : null}

      {step === 'hours' ? (
        <HoursStep
          hours={shownHours}
          need={need}
          quality={quality}
          health={<SleepFromHealth date={today} onFilled={(m) => setHours(stepperHours(m))} />}
          onChange={(h) => {
            playHaptic('tick');
            setHours(Math.max(SLEEP_HOURS.min, Math.min(SLEEP_HOURS.max, h)));
          }}
        />
      ) : null}

      {step === 'charge' && quality ? <ChargeStep charge={charge} streak={streak} average={average} checkins={streakDays} /> : null}

      {step === 'day' ? (
        <View style={styles.block}>
          <ScreenHeader title={copy.goodMorning.pickTitle} line={copy.goodMorning.pickSubtitle} />
          {DAY_TYPES.map((t, i) => (
            <FadeIn key={t} delayMs={i * duration.stagger}>
              <DayCard
                type={t}
                mission={missionOf(t)}
                recommended={t === recommended}
                selected={(dayType ?? recommended) === t}
                onPress={() => {
                  playHaptic('tick');
                  setDayType(t);
                }}
              />
            </FadeIn>
          ))}
        </View>
      ) : null}

      {step === 'set' ? <SetStep mission={missionOf(dayType ?? recommended)} checkins={streakDays} /> : null}
    </Screen>
  );
}

function SleepStep({ name, quality, onPick }: { name: string | null; quality: SleepQuality | null; onPick: (q: SleepQuality) => void }) {
  return (
    <View style={[styles.block, styles.fillPage]}>
      <ScreenHeader title={copy.goodMorning.sleepQ} kicker={copy.goodMorning.hello(name)} />
      <Sky quality={quality} />
      <MoodRow quality={quality} onPick={onPick} />
    </View>
  );
}

/** A sky that answers the mood: storm to sparkle. The icon floats; a pick pops it. */
function Sky({ quality }: { quality: SleepQuality | null }) {
  const reduceMotion = useReduceMotion();
  const [float] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: duration.slow * 3, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [float, reduceMotion]);
  useEffect(() => {
    if (!quality || reduceMotion) return;
    pop.setValue(0.5);
    const anim = Animated.spring(pop, { toValue: 1, friction: 3, tension: 140, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [quality, pop, reduceMotion]);
  return (
    <LinearGradient colors={quality ? MOOD_SKIES[quality] : gradient.dawn} start={{ x: 0, y: 0 }} end={{ x: 0.4, y: 1 }} style={styles.sky} testID="gm-sky">
      {quality && quality >= 4 ? <Confetti /> : null}
      <Animated.View
        style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.sm] }) }, { scale: pop }] }}
      >
        <View style={styles.skyIcon}>{quality ? <Icon name={MOOD_ICONS[quality]} tint={color.onPrimary} hero /> : <NightSky />}</View>
      </Animated.View>
      <AppText variant="bodyLarge" weight="semibold" tone={quality ? 'onPrimary' : 'default'} align="center" testID="gm-mood-line">
        {quality ? copy.goodMorning.moodLines[quality - 1] : copy.goodMorning.tapToPick}
      </AppText>
    </LinearGradient>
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
          <View style={[styles.moodIcon, quality === q ? styles.moodIconOn : null]}>
            <Icon name={quality === q ? MOOD_ICONS[q] : MOOD_OUTLINES[q]} tint={quality === q ? MOOD_TINTS[q] : color.textSecondary} />
          </View>
          <AppText variant="caption" weight="semibold" tone={quality === q ? 'default' : 'secondary'} align="center">
            {copy.goodMorning.moodNames[q - 1]}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

function HoursStep({
  hours,
  need,
  quality,
  health,
  onChange,
}: {
  hours: number;
  need: { min: number; max: number };
  quality: SleepQuality | null;
  /** Stage 26: the line from Apple Health or Health Connect, or the button to connect. */
  health: ReactNode;
  onChange: (h: number) => void;
}) {
  const verdict = sleepVerdict(hours, need);
  const sweet = verdict === 'sweet';
  // Landing in the sweet spot: a buzz, a ding and a burst (once each time it's reached).
  const [burst, setBurst] = useState(0);
  const [wasSweet, setWasSweet] = useState(sweet);
  if (sweet !== wasSweet) {
    setWasSweet(sweet);
    if (sweet) setBurst(burst + 1);
  }
  useEffect(() => {
    if (burst === 0) return;
    playHaptic('stepDone');
    playSound('quest');
  }, [burst]);
  const d = size.chefTimer * 1.15;
  const stroke = size.recapRingStroke;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fill = Math.min(1, hours / need.max);
  return (
    <View style={styles.block}>
      {quality ? (
        <View style={[styles.pill, styles.feeling]} testID="gm-feeling">
          <Icon name={MOOD_ICONS[quality]} tint={MOOD_TINTS[quality]} small />
          <AppText variant="small" weight="semibold">
            {copy.goodMorning.feeling(copy.goodMorning.moodNames[quality - 1])}
          </AppText>
        </View>
      ) : null}
      <ScreenHeader title={copy.goodMorning.hoursQ} />
      {health}
      <View style={styles.hoursRow}>
        <Pressable testID="gm-less" accessibilityRole="button" accessibilityLabel={copy.goodMorning.less} onPress={() => onChange(hours - SLEEP_HOURS.step)} style={styles.stepper}>
          <Icon name="remove" tint={color.accent} />
        </Pressable>
        <View style={styles.ringWrap}>
          <Svg width={d} height={d}>
            <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
            <Circle
              cx={d / 2}
              cy={d / 2}
              r={r}
              stroke={sweet ? color.gold : color.accent}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - fill)}
              transform={`rotate(-90 ${d / 2} ${d / 2})`}
            />
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <AppText variant="display" weight="bold" tone={sweet ? 'gold' : 'default'} testID="gm-hours">
              {copy.goodMorning.hoursValue(hours)}
            </AppText>
            <AppText tone="secondary">{copy.goodMorning.hoursUnit}</AppText>
          </View>
          {burst > 0 ? <Sparkles key={burst} /> : null}
        </View>
        <Pressable testID="gm-more" accessibilityRole="button" accessibilityLabel={copy.goodMorning.more} onPress={() => onChange(hours + SLEEP_HOURS.step)} style={styles.stepper}>
          <Icon name="add" tint={color.accent} />
        </Pressable>
      </View>
      <View style={styles.moons} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: MOON_COUNT }, (_, i) => {
          const hour = i + 1;
          const lit = hours >= hour ? 1 : hours >= hour - 0.5 ? 0.5 : 0;
          return <Moon key={hour} lit={lit} inSpot={hour > need.min - 1 && hour <= need.max} onPress={() => onChange(hour)} />;
        })}
      </View>
      <AppText variant="small" tone="gold" weight="semibold" testID="gm-sweet-spot">
        {copy.goodMorning.sweetSpot(need.min, need.max)}
      </AppText>
      {sweet ? (
        <FadeIn key={`sweet-${burst}`}>
          <View style={[styles.pill, styles.sweetPill]} testID="gm-sweet-hit">
            <Icon name="star" tint={color.gold} small />
            <AppText weight="semibold" tone="gold">
              {copy.goodMorning.sweetSpotHit}
            </AppText>
          </View>
        </FadeIn>
      ) : null}
      <AppText variant="bodyLarge" weight="semibold" tone={sweet ? 'energy' : 'default'} testID="gm-verdict">
        {copy.goodMorning.verdicts[verdict]}
      </AppText>
    </View>
  );
}

/** An hour's moon: it pops when it lights up. */
function Moon({ lit, inSpot, onPress }: { lit: number; inSpot: boolean; onPress: () => void }) {
  const reduceMotion = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (lit === 0 || reduceMotion) return;
    scale.setValue(0.4);
    const anim = Animated.spring(scale, { toValue: 1, friction: 3, tension: 200, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [lit, scale, reduceMotion]);
  return (
    <Pressable onPress={onPress} style={[styles.moon, inSpot && styles.moonSpot]}>
      <Animated.View style={{ opacity: lit === 0 ? opacity.muted : lit === 0.5 ? opacity.pressed : opacity.full, transform: [{ scale }] }}>
        <Icon name={lit > 0 ? 'moon' : 'moon-outline'} tint={lit > 0 ? color.gold : color.textMuted} small />
      </Animated.View>
    </Pressable>
  );
}

/** A burst of stars from the middle of the ring. Nothing with Reduce Motion. */
function Sparkles() {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(t, { toValue: 1, duration: duration.slow * 2, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [t, reduceMotion]);
  if (reduceMotion) return null;
  const reach = size.chefTimer * 0.6;
  return (
    <View style={styles.ringCenter} pointerEvents="none">
      {Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        return (
          <Animated.View
            key={i}
            style={[
              styles.spark,
              {
                opacity: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * reach] }) },
                  { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * reach] }) },
                  { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.2, 0.6] }) },
                ],
              },
            ]}
          >
            <Icon name="star" tint={i % 2 ? color.gold : color.energy} small />
          </Animated.View>
        );
      })}
    </View>
  );
}

function ChargeStep({ charge, streak, average, checkins }: { charge: number; streak: number; average: number | null; checkins: number }) {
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
  const colors = tier === 'low' ? gradient.protein : tier === 'half' ? gradient.swap : gradient.flame;
  // A band of light sweeps across the battery while it's charging.
  const [shine] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = loopOf(Animated.timing(shine, { toValue: 1, duration: duration.checkinCharge, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [shine, reduceMotion]);
  return (
    <View style={[styles.block, styles.center]}>
      {tier === 'full' ? <Confetti delayMs={duration.checkinStamp} /> : null}
      <ScreenHeader title={copy.goodMorning.chargeTitle} />
      <View style={styles.batteryRow} accessible accessibilityLabel={`${copy.goodMorning.chargeTitle}: ${copy.goodMorning.chargePercent(charge)}`} testID="gm-charge">
        <View style={styles.battery}>
          <Animated.View style={[styles.batteryFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
            <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
            {reduceMotion ? null : (
              <Animated.View
                style={[styles.shine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-size.checkinBatteryWidth, size.checkinBatteryWidth] }) }] }]}
              >
                <LinearGradient colors={gradient.shine} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.flex} />
              </Animated.View>
            )}
          </Animated.View>
          <View style={styles.batteryLabel} pointerEvents="none">
            <Icon name="flash" tint={color.text} small />
            <RollingNumber variant="title" weight="bold" value={charge} from={reduceMotion ? charge : 0} durationMs={duration.checkinCharge} format={(n) => copy.goodMorning.chargePercent(n)} testID="gm-charge-value" />
          </View>
        </View>
        <View style={styles.batteryCap} />
      </View>
      <Animated.View style={[styles.center, styles.gapSm, { opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) }] }]}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stamp}>
          <AppText variant="title" weight="bold" tone="onPrimary" testID="gm-charge-tier">
            {copy.goodMorning.chargeTiers[tier]}
          </AppText>
        </LinearGradient>
        <AppText weight="semibold" align="center">
          {copy.goodMorning.chargeLines[tier]}
        </AppText>
        <View style={[styles.pill, styles.streakPill]} testID="gm-checkin-streak">
          <Icon name="flame" tint={color.protein} small />
          <AppText variant="small" weight="semibold" tone="protein">
            {copy.goodMorning.checkinStreak(checkins)}
          </AppText>
        </View>
        {streak > 0 ? (
          <View style={styles.pill} testID="gm-streak">
            <Icon name="moon" tint={color.gold} small />
            <AppText variant="small" weight="semibold" tone="gold">
              {copy.goodMorning.sleepStreak(streak)}
            </AppText>
          </View>
        ) : null}
        {average !== null ? (
          <AppText variant="small" tone="secondary" testID="gm-average">
            {copy.goodMorning.sleepAverage(average)}
          </AppText>
        ) : null}
      </Animated.View>
    </View>
  );
}

function MissionLines({ mission, stagger = false }: { mission: Mission; stagger?: boolean }) {
  const rows: [IconName, string][] = [
    ['walk', copy.goodMorning.steps(mission.steps)],
    [mission.moveKind === 'stretch' ? 'body' : 'flash', copy.goodMorning.move(mission.moveMinutes, mission.moveKind)],
    ['barbell', copy.goodMorning.protein(mission.proteinG)],
    ['moon', copy.goodMorning.bedtime(mission.bedtimeMinutes)],
  ];
  return (
    <View style={styles.lines}>
      {rows.map(([icon, text], i) => (
        <FadeIn key={text} delayMs={stagger ? i * duration.stagger : 0}>
          <View style={styles.line}>
            <Icon name={icon} tint={stagger ? color.accent : color.textMuted} small />
            <AppText variant="small" weight="semibold">
              {text}
            </AppText>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

function DayCard({ type, mission, recommended, selected, onPress }: { type: DayType; mission: Mission; recommended: boolean; selected: boolean; onPress: () => void }) {
  const day = copy.goodMorning.days[type];
  const reduceMotion = useReduceMotion();
  // The recommended day breathes, gently, until something is picked.
  const [breathe] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!recommended || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: duration.slow * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [recommended, breathe, reduceMotion]);
  return (
    <Animated.View style={{ transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) }] }}>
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
          <View style={styles.dayName}>
            <AppText variant="bodyLarge" weight="semibold">
              {day.name}
            </AppText>
            {recommended ? (
              <View style={styles.recommended} testID={`gm-day-${type}-recommended`}>
                <AppText variant="caption" weight="semibold" tone="gold">
                  {copy.goodMorning.recommended}
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="small" tone="secondary">
            {day.line}
          </AppText>
        </View>
      </View>
      {selected ? <MissionLines mission={mission} stagger /> : null}
    </Pressable>
    </Animated.View>
  );
}

function SetStep({ mission, checkins }: { mission: Mission; checkins: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.spring(pop, { toValue: 1, friction: 4, tension: 90, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [pop, reduceMotion]);
  return (
    <View style={[styles.block, styles.center]} testID="gm-set">
      <Confetti />
      <Animated.View
        style={{
          transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) }],
        }}
      >
        <LinearGradient colors={DAY_COLORS[mission.dayType]} style={styles.setBadge}>
          <Icon name={DAY_ICONS[mission.dayType]} tint={color.onPrimary} big />
        </LinearGradient>
      </Animated.View>
      <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
        {copy.goodMorning.setTitle}
      </AppText>
      <AppText variant="bodyLarge" weight="semibold" tone="energy" align="center" testID="gm-set-line">
        {copy.goodMorning.setLines[mission.dayType]}
      </AppText>
      <FadeIn delayMs={duration.stagger}>
        <View style={[styles.pill, styles.streakPill]} testID="gm-set-streak">
          <Icon name="flame" tint={color.protein} small />
          <AppText variant="small" weight="semibold" tone="protein">
            {copy.goodMorning.checkinStreak(checkins)}
          </AppText>
        </View>
      </FadeIn>
      <View style={styles.setCard}>
        <MissionLines mission={mission} stagger />
      </View>
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  // The sky takes the page, so the moods land by the thumb.
  fillPage: { flexGrow: 1 },
  sky: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.xl, padding: spacing.lg, overflow: 'hidden' },
  skyIcon: { width: size.nightSky, height: size.nightSky, alignItems: 'center', justifyContent: 'center' },
  feeling: { alignSelf: 'flex-start', backgroundColor: color.surfaceRaised },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute' },
  sweetPill: { alignSelf: 'flex-start' },
  streakPill: { backgroundColor: color.proteinSoft },
  shine: { position: 'absolute', top: 0, bottom: 0, width: '60%' },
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
    backgroundColor: color.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodIconOn: { backgroundColor: color.chosen },
  hoursRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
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
  /** The day's name with its tag beside it, so the line under them has the whole width. */
  dayName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xxs },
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
}));
