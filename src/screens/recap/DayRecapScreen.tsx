// The daily recap (Stage 19): your day, replayed and scored. The score counts
// up as the ring fills; the tier stamps in with a buzz (and confetti from "On
// fire" up); then each part's bar fills, one after another, with its points.
// Below: the day's highlights, "New best day!" when it beats the last five
// weeks, and one boost for tomorrow (or "Still time today"). Step back a day or
// forward. Reduce Motion: everything shows at once, still.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import { type DayScore, type DayTier, SCORE_MAX, SCORE_PARTS, type ScorePart } from '@core/dayScore.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { PhotoRow } from '@/components/PhotoCell.tsx';
import { RollingNumber } from '@/components/RollingNumber.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { copy } from '@/copy/en-US.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useMealPhotos } from '@/photos/mealPhotos.ts';
import type { MealPhoto } from '@/photos/photoIndex.ts';
import { useProfile } from '@/profile/profile.ts';
import { recapOn, RECAP_DAYS_BACK } from '@/recap/dayRecap.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Each tier's colors: warm to hot to gold. */
const TIER_COLORS: Record<DayTier, readonly [string, string]> = colorMap(() => ({
  fresh: gradient.garden,
  warm: gradient.garden,
  solid: gradient.swap,
  strong: gradient.primary,
  fire: gradient.protein,
  legendary: gradient.flame,
}));

const PART_ICONS: Record<ScorePart, IconName> = { protein: 'barbell', logging: 'restaurant', fuel: 'flash', move: 'flame', quests: 'flag' };

function dayTitle(date: LocalDate): string {
  const [, month, day] = date.split('-').map(Number);
  return copy.days.title(copy.weekdays[isoWeekday(date) - 1], copy.monthsLong[month - 1], day);
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function DayRecapScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const { photos } = useMealPhotos();
  const today = toAppDay(nowMs, timeZone).date;
  const asked = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;
  const [date, setDate] = useState<LocalDate>(asked > today ? today : asked);
  useEffect(() => {
    track('day_recap_viewed', { date: asked === today ? 'today' : 'earlier' });
  }, [asked, today]);

  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen />;
  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const { day, bestBefore, newBest } = recapOn(date, profile, merged, state, timeZone);
  const isToday = date === today;
  // The day's own plates, first to last (a dish's older photo doesn't count here).
  const plates = photos.filter((p) => p.mealId !== null && merged.meals.has(p.mealId) && toAppDay(p.at, timeZone).date === date).reverse();
  const earliest = addDays(today, -RECAP_DAYS_BACK);

  return (
    <Screen
      back={goBack}
      footer={
        <>
          <PrimaryButton testID="recap-done" label={copy.dayRecap.done} onPress={goBack} leading={<Icon name="sparkles" tint={color.onPrimary} />} />
          <View style={styles.nav}>
            {date > earliest ? <TextLink testID="recap-prev" label={copy.dayRecap.dayBefore} onPress={() => setDate(addDays(date, -1))} /> : null}
            {date < today ? <TextLink testID="recap-next" label={copy.dayRecap.nextDay} onPress={() => setDate(addDays(date, 1))} /> : null}
          </View>
        </>
      }
    >
      {/* A new key per day replays the whole reveal. */}
      <Reveal key={date} day={day} isToday={isToday} title={isToday ? copy.days.today : dayTitle(date)} newBest={newBest} bestBefore={bestBefore} streak={state.streak.current} plates={plates} />
    </Screen>
  );
}

function Reveal({
  day,
  isToday,
  title,
  newBest,
  bestBefore,
  streak,
  plates,
}: {
  day: DayScore;
  isToday: boolean;
  title: string;
  newBest: boolean;
  bestBefore: number;
  streak: number;
  plates: readonly MealPhoto[];
}) {
  const reduceMotion = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(reduceMotion ? day.score / 100 : 0));
  const [stamp] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const [stamped, setStamped] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;
    const ring = Animated.timing(fill, { toValue: day.score / 100, duration: duration.recapCount, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    const pop = Animated.sequence([Animated.delay(duration.recapStamp), Animated.spring(stamp, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })]);
    ring.start();
    pop.start();
    const timer = setTimeout(() => {
      setStamped(true);
      if (day.mealCount === 0) return;
      playHaptic(day.score >= 75 ? 'stepDone' : 'tick');
      playSound(day.score >= 75 ? 'level' : 'quest');
    }, duration.recapStamp);
    return () => {
      ring.stop();
      pop.stop();
      clearTimeout(timer);
    };
  }, [day.score, day.mealCount, fill, stamp, reduceMotion]);

  const d = size.recapRing;
  const stroke = size.recapRingStroke;
  const r = (d - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const tierColors = TIER_COLORS[day.tier];
  const tierName = copy.dayRecap.tiers[day.tier];

  return (
    <View style={styles.root}>
      <ScreenHeader kicker={title} kickerTestID="recap-date" title={copy.dayRecap.title(isToday)} />

      <View style={styles.ringWrap} accessible accessibilityLabel={copy.dayRecap.scoreLabel(day.score, tierName)} testID="recap-score">
        {stamped && day.score >= 75 ? <Confetti /> : null}
        <Svg width={d} height={d}>
          <Defs>
            <SvgGradient id="recapRing" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={tierColors[0]} />
              <Stop offset="1" stopColor={tierColors[1]} />
            </SvgGradient>
          </Defs>
          <Circle cx={d / 2} cy={d / 2} r={r} stroke={color.ringTrack} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={d / 2}
            cy={d / 2}
            r={r}
            stroke="url(#recapRing)"
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={fill.interpolate({ inputRange: [0, 1], outputRange: [circumference, 0] })}
            transform={`rotate(-90 ${d / 2} ${d / 2})`}
          />
        </Svg>
        <View style={styles.ringCenter} pointerEvents="none">
          <RollingNumber variant="display" weight="bold" value={day.score} from={reduceMotion ? day.score : 0} durationMs={duration.recapCount} testID="recap-score-value" />
          <AppText variant="small" tone="secondary">
            {copy.dayRecap.outOf}
          </AppText>
        </View>
      </View>

      <Animated.View style={[styles.stampWrap, { opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }] }]}>
        <LinearGradient colors={tierColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.stamp}>
          <AppText variant="title" weight="bold" tone="onPrimary" testID="recap-tier">
            {tierName}
          </AppText>
        </LinearGradient>
        <AppText weight="semibold" align="center" testID="recap-tier-line">
          {copy.dayRecap.tierLines[day.tier]}
        </AppText>
        {newBest ? (
          <View style={styles.best} testID="recap-new-best">
            <Icon name="trophy" tint={color.gold} small />
            <AppText weight="semibold" tone="gold">
              {copy.dayRecap.newBest}
            </AppText>
          </View>
        ) : bestBefore > 0 && day.mealCount > 0 ? (
          <AppText variant="small" tone="secondary" testID="recap-best">
            {copy.dayRecap.bestSoFar(bestBefore)}
          </AppText>
        ) : null}
      </Animated.View>

      {plates.length > 0 ? (
        <Section title={copy.photos.title} testID="recap-plates">
          {Array.from({ length: Math.ceil(plates.length / 3) }, (_, i) => (
            <PhotoRow key={i} photos={plates.slice(i * 3, i * 3 + 3)} of={Math.min(3, Math.max(2, plates.length))} />
          ))}
        </Section>
      ) : null}

      <Section title={copy.dayRecap.breakdown}>
        <Card style={styles.parts}>
          {SCORE_PARTS.map((part, i) => (
            <PartRow key={part} part={part} points={day.parts[part]} index={i} reduceMotion={reduceMotion} />
          ))}
        </Card>
      </Section>

      {day.mealCount > 0 ? (
        <Section title={copy.dayRecap.highlights}>
          <View style={styles.chips} testID="recap-highlights">
            <Chip icon="barbell" text={copy.dayRecap.protein(day.proteinG, day.proteinTargetG)} tone="protein" />
            <Chip icon="restaurant" text={copy.dayRecap.meals(day.mealCount)} />
            {day.bestMeal ? <Chip icon="star" text={copy.dayRecap.bestMeal(day.bestMeal.name, day.bestMeal.proteinG)} tone="gold" /> : null}
            {day.workoutMinutes > 0 ? <Chip icon="flame" text={copy.dayRecap.moved(day.workoutMinutes)} /> : null}
            {day.questsTotal > 0 ? <Chip icon="flag" text={copy.dayRecap.quests(day.questsDone, day.questsTotal)} /> : null}
            {day.swaps > 0 ? <Chip icon="swap-horizontal" text={copy.dayRecap.flips(day.swaps)} tone="swap" /> : null}
            {isToday && streak > 1 ? <Chip icon="flame" text={copy.dayRecap.streak(streak)} tone="gold" /> : null}
          </View>
        </Section>
      ) : null}

      <View style={styles.boost} testID="recap-boost">
        <Icon name={day.boost ? 'rocket' : 'trophy'} tint={color.gold} />
        <View style={styles.flex}>
          <AppText weight="semibold" tone="gold">
            {day.boost ? copy.dayRecap.boostTitle(isToday) : copy.dayRecap.perfect}
          </AppText>
          {day.boost ? <AppText>{copy.dayRecap.boosts[day.boost.part](day.boost.points)}</AppText> : null}
        </View>
      </View>
    </View>
  );
}

function PartRow({ part, points, index, reduceMotion }: { part: ScorePart; points: number; index: number; reduceMotion: boolean }) {
  const max = SCORE_MAX[part];
  const [grow] = useState(() => new Animated.Value(reduceMotion ? points / max : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.sequence([
      Animated.delay(duration.recapPartsAt + index * duration.recapPartStagger),
      Animated.timing(grow, { toValue: points / max, duration: duration.recapBarFill, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [grow, index, max, points, reduceMotion]);
  const full = points >= max;
  return (
    <View style={styles.part} testID={`recap-part-${part}`} accessible accessibilityLabel={`${copy.dayRecap.parts[part]}: ${copy.dayRecap.partPoints(points, max)}`}>
      <Icon name={PART_ICONS[part]} tint={full ? color.gold : color.protein} small />
      <AppText weight="semibold" style={styles.partLabel}>
        {copy.dayRecap.parts[part]}
      </AppText>
      <View style={styles.bar}>
        <Animated.View style={[styles.barFill, { width: grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
          <LinearGradient colors={full ? gradient.flame : gradient.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fillGradient} />
        </Animated.View>
      </View>
      <AppText variant="small" weight="semibold" tone={full ? 'gold' : 'muted'} style={styles.points} testID={`recap-part-${part}-points`}>
        {copy.dayRecap.partPoints(points, max)}
      </AppText>
    </View>
  );
}

function Chip({ icon, text, tone }: { icon: IconName; text: string; tone?: 'protein' | 'gold' | 'swap' }) {
  const tint = tone === 'protein' ? color.protein : tone === 'gold' ? color.gold : tone === 'swap' ? color.swap : color.text;
  return (
    <View style={[styles.chip, tone === 'protein' && styles.chipProtein, tone === 'gold' && styles.chipGold, tone === 'swap' && styles.chipSwap]}>
      <Icon name={icon} tint={tint} small />
      <AppText variant="small" weight="semibold" style={styles.chipText}>
        {text}
      </AppText>
    </View>
  );
}

const styles = sheet(() => ({
  root: { gap: spacing.xl },
  parts: { gap: spacing.none, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  ringWrap: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  ringCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  stampWrap: { alignItems: 'center', gap: spacing.sm },
  stamp: { borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  best: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  part: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touchMin },
  partLabel: { width: size.scoreLabel },
  bar: { flex: 1, height: size.recapBar, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  fillGradient: { flex: 1 },
  points: { minWidth: size.touchMin, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chipText: { flexShrink: 1 },
  chip: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chipProtein: { backgroundColor: color.proteinSoft },
  chipGold: { backgroundColor: color.goldSoft },
  chipSwap: { backgroundColor: color.swapSoft },
  boost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.gold,
    backgroundColor: color.goldSoft,
    padding: spacing.md,
  },
  nav: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
}));
