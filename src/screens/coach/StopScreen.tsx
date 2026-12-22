// The next stop (Stage 35): one stop on today's protein path, opened from a
// coach nudge or a stop in Plan my day. The dish with its protein popping onto
// it, where it gets today, the whole day as a route (what's logged, this stop
// glowing, what's after, and where it lands), and one tap to log it, cook it
// along, swap the dish, or say what was eaten instead.
//
// It's worked out live when it opens, so a stop already covered moves on to the
// next one, and a day that's hit its target celebrates instead. Swapping keeps
// Plan my day and the nudges on the same dish. Reduce Motion: nothing moves.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { baseReroll } from '@core/coachNudges.ts';
import { PATH_DAY_START, type PathSlot, type PathStop, pathSlotAt, proteinPath } from '@core/coachMoves.ts';
import { toAppDay } from '@core/days.ts';

import { track } from '@/analytics/index.ts';
import { currentUserId } from '@/auth/session.ts';
import { bootStore } from '@/boot/boot.ts';
import { useNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { PhotoFrame } from '@/components/DishPhoto.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { ProteinLanding } from '@/components/ProteinLanding.tsx';
import { Screen } from '@/components/Screen.tsx';
import { type CoachExtras, loadCoach, rerollToday, useCoach } from '@/coach/coachChat.ts';
import { myCoachDay } from '@/coach/myCoachContext.ts';
import { coachPrefs, cookStop, fixedStops, logStop, type StopDish, stopDish } from '@/coach/nextStop.ts';
import { usePlan } from '@/cook/weekPlan.ts';
import { copy } from '@/copy/en-US.ts';
import { waterStore } from '@/health/water.ts';
import { refreshHome, useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { useTaste } from '@/learn/taste.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useDishPhoto } from '@/photos/mealPhotos.ts';
import { useProfile } from '@/profile/profile.ts';
import { useStore } from '@/state/store.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const MINUTE_MS = 60_000;
const SLOT_ORDER: readonly PathSlot[] = ['breakfast', 'lunch', 'snack', 'dinner', 'late'];
const isSlot = (v: unknown): v is PathSlot => SLOT_ORDER.includes(v as PathSlot);

function goHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** The current stop's ring breathing out from its dot (still with Reduce Motion). */
function NowGlow() {
  const reduceMotion = useReduceMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: duration.stopGlow, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, t]);
  if (reduceMotion) return null;
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1, size.stopGlow] });
  const fade = t.interpolate({ inputRange: [0, 1], outputRange: [opacity.muted, opacity.none] });
  return <Animated.View pointerEvents="none" style={[styles.glow, { opacity: fade, transform: [{ scale }] }]} />;
}

/** "+42g" popping onto the dish (just there with Reduce Motion). */
/** The dish: your photo of it with the protein stamped on, or its name and the stamp side by side. */
function DishLead({ name, grams }: { name: string; grams: number }) {
  const photo = useDishPhoto(name);
  return (
    <>
      {photo ? (
        <View>
          <PhotoFrame uri={photo.uri} label={copy.photos.of(name)} height={size.photoHero} testID="stop-picture" />
          <View style={styles.badgeOver}>
            <Badge grams={grams} />
          </View>
        </View>
      ) : null}
      <View style={styles.dishRow}>
        <AppText variant={photo ? 'title' : 'headline'} weight="bold" style={styles.dishName} testID="stop-dish">
          {name}
        </AppText>
        {photo ? null : <Badge grams={grams} />}
      </View>
    </>
  );
}

function Badge({ grams }: { grams: number }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.sequence([Animated.delay(duration.stopBadge / 2), Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true })]).start();
  }, [pop, reduceMotion]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] });
  return (
    <Animated.View style={[styles.badge, { opacity: pop, transform: [{ scale }] }]} testID="stop-protein">
      <AppText variant="bodyLarge" weight="semibold" tone="onPrimary">
        {copy.coachChat.path.plus(grams)}
      </AppText>
      <AppText variant="caption" weight="semibold" tone="onPrimary">
        {copy.stop.proteinWord}
      </AppText>
    </Animated.View>
  );
}

interface RouteNode {
  slot: PathSlot;
  kind: 'done' | 'stop' | 'here';
  name: string;
  grams: number;
  /** From Plan your week. */
  planned: boolean;
}

/** The day as a route: logged meals, this stop glowing, the stops after it, and where it lands. */
function DayRoute({ nodes, landsAtG, targetG }: { nodes: RouteNode[]; landsAtG: number; targetG: number }) {
  const ICON: Record<RouteNode['kind'], IconName | null> = { done: 'checkmark', stop: null, here: 'restaurant' };
  return (
    <View style={styles.route} testID="stop-route">
      <AppText variant="small" weight="semibold" tone="secondary">
        {copy.stop.routeTitle}
      </AppText>
      {nodes.map((n, i) => {
        const icon = ICON[n.kind];
        return (
          <FadeIn key={`${n.kind}-${n.slot}`} delayMs={i * duration.stopStagger} style={styles.node}>
            <View style={styles.rail}>
              <View style={styles.dotBox}>
                {n.kind === 'here' ? <NowGlow /> : null}
                <View style={[styles.dot, n.kind === 'done' && styles.dotDone, n.kind === 'here' && styles.dotHere]}>
                  {icon ? <Icon name={icon} tint={color.onPrimary} small /> : null}
                </View>
              </View>
              <View style={[styles.line, n.kind === 'done' && styles.lineDone]} />
            </View>
            <View style={styles.nodeBody} testID={`stop-node-${i}`}>
              <AppText variant="caption" weight="semibold" tone={n.kind === 'here' ? 'energy' : 'muted'}>
                {n.kind === 'here' ? `${copy.stop.nowTag}  ${copy.coachNudge.slots[n.slot]}` : n.kind === 'done' ? `${copy.coachNudge.slots[n.slot]}  ${copy.stop.logged}` : `${copy.coachChat.path.times[n.slot]}  ${copy.coachNudge.slots[n.slot]}`}
              </AppText>
              <AppText weight={n.kind === 'here' ? 'bold' : 'semibold'} numberOfLines={1} tone={n.kind === 'done' ? 'muted' : 'default'}>
                {n.name}
              </AppText>
              {n.planned ? (
                <View style={styles.tag} testID={`stop-node-planned-${i}`}>
                  <Icon name="calendar" tint={color.swap} small />
                  <AppText variant="caption" weight="semibold" tone="swap">
                    {copy.coachChat.path.planned}
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText variant="small" weight="semibold" tone={n.kind === 'done' ? 'muted' : 'protein'}>
              {n.kind === 'done' ? copy.stop.grams(n.grams) : copy.coachChat.path.plus(n.grams)}
            </AppText>
          </FadeIn>
        );
      })}
      <FadeIn delayMs={nodes.length * duration.stopStagger} style={styles.node}>
        <View style={styles.rail}>
          <View style={styles.dotBox}>
            <View style={[styles.dot, styles.dotFlag]}>
              <Icon name={landsAtG >= targetG ? 'trophy' : 'flag'} tint={color.onPrimary} small />
            </View>
          </View>
        </View>
        <AppText weight="semibold" tone={landsAtG >= targetG ? 'gold' : 'default'} style={styles.nodeBody} testID="stop-lands">
          {copy.stop.lands(landsAtG, targetG)}
        </AppText>
      </FadeIn>
    </View>
  );
}

export function StopScreen() {
  const params = useLocalSearchParams<{ slot?: string; from?: string }>();
  const timeZone = useTimeZone();
  const profile = useProfile();
  // Stage 45: numbers off hides calories here too.
  const numbersOff = useNumbersOff();
  const data = useHomeData();
  const ops = useOutboxOps();
  const nowMs = useNow(MINUTE_MS);
  const learning = useTaste();
  const coach = useCoach();
  const water = useStore(waterStore);
  const boot = useStore(bootStore);
  const appTime = toAppDay(nowMs, timeZone);
  const today = appTime.date;
  const userId = currentUserId();
  const dishes = usePlan(today);
  const asked: PathSlot | null = isSlot(params.slot) ? params.slot : null;

  useEffect(() => {
    track('coach_stop_opened', { slot: asked ?? 'next', from: params.from === 'nudge' ? 'nudge' : 'coach' });
    if (!data.server) void refreshHome();
    // Once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    void loadCoach(today);
  }, [today, userId]);

  // Opened from a nudge with no account on the phone (signed out since): start from the top.
  if (!profile) return boot.ready ? <Redirect href="/" /> : <Screen>{null}</Screen>;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const coachReady = coach.userId === userId && coach.date === today;
  const day = myCoachDay({
    today,
    appMinutes: appTime.minutes,
    merged,
    state,
    timeZone,
    showCalories: profile.calorieView !== 'protein_only' && !numbersOff,
    waterGlasses: water.date === today ? water.glasses : 0,
    vibe: coach.vibe,
  });
  const extras: CoachExtras = {
    name: profile.displayName,
    gentle: profile.pregnantOrBreastfeeding === true,
    prefs: coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : []),
    fixed: fixedStops(dishes, today),
  };
  const proteinG = Math.round(state.today.proteinG);
  const targetG = Math.round(state.targets.proteinG);
  const path = proteinPath({
    appMinutes: Math.max(appTime.minutes, PATH_DAY_START),
    mealMinutes: day.mealsToday.map((m) => m.minutes),
    proteinG,
    targetG,
    prefs: extras.prefs,
    reroll: coachReady ? coach.pathReroll : baseReroll(today),
    fixed: extras.fixed,
  });
  // The stop asked for, or the next one when it's covered (a meal logged since the nudge).
  const stop: PathStop | null = path.stops.find((s) => s.slot === asked) ?? path.stops[0] ?? null;
  const dish: StopDish | null = stop ? stopDish(stop, dishes) : null;
  const showCalories = profile.calorieView !== 'protein_only' && !numbersOff;

  if (!stop || !dish) {
    const hit = targetG > 0 && proteinG >= targetG;
    return (
      <Screen footer={<PrimaryButton testID="stop-home" label={copy.stop.backHome} onPress={goHome} />}>
        {hit ? <Confetti /> : null}
        <View style={styles.empty} testID={hit ? 'stop-hit' : 'stop-none'}>
          <View style={[styles.emptyIcon, hit && styles.emptyIconHit]}>
            <Icon name={hit ? 'trophy' : 'map'} tint={color.onPrimary} />
          </View>
          <AppText variant="headline" weight="bold" align="center" accessibilityRole="header">
            {hit ? copy.stop.hitTitle : copy.stop.noneTitle}
          </AppText>
          <AppText align="center" tone="secondary">
            {hit ? copy.stop.hitLine(proteinG, targetG) : copy.stop.noneLine}
          </AppText>
          {!hit ? <TextLink testID="stop-say" label={copy.stop.sayElse} onPress={() => router.push('/say')} /> : null}
        </View>
      </Screen>
    );
  }

  // Meals already logged, by the window they fell in (one line each), then the path's stops.
  const done: RouteNode[] = SLOT_ORDER.flatMap((slot) => {
    const meals = day.mealsToday.filter((m) => pathSlotAt(m.minutes) === slot).sort((a, b) => a.minutes - b.minutes);
    if (meals.length === 0 || path.stops.some((s) => s.slot === slot)) return [];
    return [{ slot, kind: 'done' as const, name: meals.map((m) => m.name).join(', '), grams: meals.reduce((n, m) => n + m.proteinG, 0), planned: false }];
  });
  const ahead: RouteNode[] = path.stops.flatMap((s) => {
    const d = stopDish(s, dishes);
    return d ? [{ slot: s.slot, kind: s.slot === stop.slot ? ('here' as const) : ('stop' as const), name: d.name, grams: s.proteinG, planned: d.planned !== null }] : [];
  });
  const nodes = [...done, ...ahead].sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));

  const onLog = () => {
    playHaptic('log');
    logStop(dish, stop.slot, today);
    goHome();
  };
  const onCook = () => {
    playHaptic('select');
    cookStop(dish, today);
  };
  const onSwap = () => {
    playHaptic('cardFlip');
    rerollToday(day, extras);
  };

  const footer = (
    <>
      <PrimaryButton testID="stop-log" label={copy.stop.logIt} onPress={onLog} />
      <View style={styles.pills}>
        <Pressable testID="stop-cook" accessibilityRole="button" onPress={onCook} style={({ pressed }) => [styles.pill, styles.pillCook, { opacity: pressed ? opacity.pressed : opacity.full }]}>
          <Icon name="flame" tint={color.onPrimary} small />
          <AppText weight="semibold" tone="onPrimary">
            {copy.stop.cookIt}
          </AppText>
        </Pressable>
        {dish.planned ? null : (
          <Pressable
            testID="stop-swap"
            accessibilityRole="button"
            accessibilityLabel={copy.stop.swapLabel(dish.name)}
            disabled={!coachReady}
            onPress={onSwap}
            style={({ pressed }) => [styles.pill, styles.pillSwap, { opacity: !coachReady ? opacity.muted : pressed ? opacity.pressed : opacity.full }]}
          >
            <Icon name="shuffle" tint={color.swap} small />
            <AppText weight="semibold" tone="swap">
              {copy.stop.swap}
            </AppText>
          </Pressable>
        )}
      </View>
      <Pressable testID="stop-say" accessibilityRole="button" onPress={() => router.push('/say')} hitSlop={size.hitSlop} style={({ pressed }) => [styles.say, { opacity: pressed ? opacity.pressed : opacity.full }]}>
        <Icon name="mic" tint={color.accent} small />
        <AppText weight="semibold" tone="accent">
          {copy.stop.sayElse}
        </AppText>
      </Pressable>
    </>
  );

  return (
    <Screen footer={footer}>
      <View style={styles.header}>
        <View style={styles.kicker}>
          <View style={styles.kickerDot} />
          <AppText variant="caption" weight="semibold" tone="energy">
            {copy.stop.kicker}
          </AppText>
        </View>
        <AppText variant="headline" weight="bold" accessibilityRole="header" testID="stop-title">
          {copy.stop.heading[stop.slot]}
        </AppText>
      </View>

      <FadeIn key={dish.name} style={styles.hero}>
        <DishLead name={dish.name} grams={dish.proteinG} />
        <View style={styles.meta}>
          {dish.planned ? (
            <View style={styles.tag} testID="stop-planned">
              <Icon name="calendar" tint={color.swap} small />
              <AppText variant="small" weight="semibold" tone="swap">
                {copy.stop.plannedTag}
              </AppText>
            </View>
          ) : null}
          {dish.minutes ? (
            <View style={styles.tag}>
              <Icon name="time-outline" tint={color.textMuted} small />
              <AppText variant="small" tone="secondary">
                {copy.stop.minutes(dish.minutes)}
              </AppText>
            </View>
          ) : null}
          {showCalories ? (
            <AppText variant="small" tone="secondary">
              {copy.voice.calories(dish.calories)}
            </AppText>
          ) : null}
        </View>
      </FadeIn>

      <View style={styles.landing}>{targetG > 0 ? <ProteinLanding testID="stop" before={proteinG} added={dish.proteinG} target={targetG} /> : null}</View>

      <DayRoute nodes={nodes} landsAtG={path.landsAtG} targetG={targetG} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xxs },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  kickerDot: { width: spacing.sm, height: spacing.sm, borderRadius: radius.pill, backgroundColor: color.energy },
  hero: { gap: spacing.sm },
  badgeOver: { position: 'absolute', right: spacing.sm, bottom: -spacing.md },
  dishRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dishName: { flex: 1 },
  badge: {
    width: size.stopBadge,
    height: size.stopBadge,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.protein,
    borderWidth: size.borderWidth * 2,
    borderColor: color.background,
  },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  tag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  landing: { gap: spacing.xs },
  route: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.border, backgroundColor: color.surface },
  node: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  rail: { alignItems: 'center', width: size.stopNodeNow },
  dotBox: { width: size.stopNodeNow, height: size.stopNodeNow, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: size.stopNodeNow, height: size.stopNodeNow, borderRadius: radius.pill, backgroundColor: color.energy },
  dot: {
    width: size.stopNode,
    height: size.stopNode,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth * 2,
    borderColor: color.protein,
    backgroundColor: color.background,
  },
  dotDone: { backgroundColor: color.proteinSoft, borderColor: color.proteinSoft },
  dotHere: { width: size.stopNodeNow, height: size.stopNodeNow, backgroundColor: color.energy, borderColor: color.energy },
  dotFlag: { backgroundColor: color.gold, borderColor: color.gold },
  line: { width: size.stopLine, minHeight: spacing.md, flexGrow: 1, borderRadius: radius.pill, backgroundColor: color.border },
  lineDone: { backgroundColor: color.proteinSoft },
  nodeBody: { flex: 1, gap: spacing.xxs, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  pills: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: size.touchMin,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  pillCook: { backgroundColor: color.protein },
  pillSwap: { borderWidth: size.borderWidth, borderColor: color.swap },
  say: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: size.touchMin },
  empty: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl },
  emptyIcon: { width: size.stopBadge, height: size.stopBadge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.energy },
  emptyIconHit: { backgroundColor: color.gold },
});
