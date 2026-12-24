// Stage 44: the Food and feel lab. A bubbling beaker up top; the experiment
// that's running as seven test tubes that fill as each day does the habit;
// a result that's revealed with a tap (bars rising, the verdict stamping in);
// a picker of six 7-day experiments with one suggested; patterns from the
// person's own feel checks; and past experiments. With Reduce Motion on,
// nothing bubbles, fills or stamps.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { addDays, isoWeekday, toAppDay } from '@core/days.ts';
import {
  FEEL_DIMS,
  FEEL_MAX,
  type FeelDim,
  type FeelPattern,
  LAB_DAYS,
  LAB_KEYS,
  type LabKey,
  type LabProgress,
  type LabResult,
  labResult,
} from '@core/feel.ts';
import { fiberTargetG } from '@core/plants.ts';

import { track } from '@/analytics/index.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { copy } from '@/copy/en-US.ts';
import { feelNow, PATTERN_NEED_DAYS, seeLab, startLab, stopLab, useFeel } from '@/feel/feel.ts';
import { nightsOf, useFeelGood } from '@/feelGood/feelGood.ts';
import { useTried } from '@/firstWeek/firstWeek.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { useProfile } from '@/profile/profile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { FEEL_COLOR } from './FeelCard.tsx';

const MINUTE_MS = 60_000;

function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return copy.time.shortDate(m, d);
}

/** Three bubbles rising through the beaker, one after another. */
function Beaker() {
  const reduceMotion = useReduceMotion();
  const [rise] = useState(() => (reduceMotion ? null : [0, 1, 2].map(() => new Animated.Value(0))));
  useEffect(() => {
    if (!rise) return;
    const loops = rise.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * (duration.labBubble / 3)),
          Animated.timing(v, { toValue: 1, duration: duration.labBubble, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [rise]);
  return (
    <View style={styles.beaker} accessible={false}>
      <Icon name="flask" tint={color.onPrimary} big />
      {rise
        ? rise.map((v, i) => (
            <Animated.View
              key={i}
              style={[
                styles.rise,
                { left: spacing.sm + i * spacing.md },
                {
                  opacity: v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size.labBeaker] }) }],
                },
              ]}
            />
          ))
        : null}
    </View>
  );
}

/** One day of the experiment: a glass tube that fills when the day did the habit. */
function Tube({ day, index, weekday }: { day: LabProgress['days'][number]; index: number; weekday: number }) {
  const reduceMotion = useReduceMotion();
  const target = day.did === true ? 1 : 0;
  const [fill] = useState(() => new Animated.Value(reduceMotion ? target : 0));
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(target);
      return;
    }
    const anim = Animated.timing(fill, { toValue: target, duration: duration.labFill, delay: index * duration.labStagger, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [fill, index, reduceMotion, target]);
  const state = day.today ? copy.feel.didWords.today : day.did === null ? copy.feel.didWords.ahead : day.did ? copy.feel.didWords.done : copy.feel.didWords.missed;
  return (
    <View style={styles.tubeCol} testID={`lab-tube-${day.n}`} accessible accessibilityLabel={copy.feel.dayLabel(day.n, state)}>
      <View style={[styles.tube, day.today ? styles.tubeToday : null]}>
        <Animated.View style={[styles.tubeFill, { height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
          <LinearGradient colors={gradient.labTube} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {day.felt ? <View style={styles.feltDot} testID={`lab-tube-${day.n}-felt`} /> : null}
      </View>
      <AppText variant="caption" weight={day.today ? 'bold' : 'semibold'} tone={day.today ? 'swap' : 'muted'}>
        {copy.weekdays[weekday - 1].slice(0, 1)}
      </AppText>
    </View>
  );
}

/** Before and with-it bars for one feeling, rising in on reveal. */
function ResultRow({ dim, result, index }: { dim: FeelDim; result: LabResult; index: number }) {
  const reduceMotion = useReduceMotion();
  const r = result.dims[dim];
  const [grow] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.timing(grow, { toValue: 1, duration: duration.labReveal, delay: index * duration.labStagger * 2, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [grow, index, reduceMotion]);
  const bar = (value: number | null) =>
    grow.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.round(((value ?? 0) / FEEL_MAX) * 100)}%`] });
  const change = r.change;
  return (
    <View style={styles.resultRow} testID={`lab-result-${dim}`}>
      <View style={styles.resultHead}>
        <View style={[styles.dimDot, { backgroundColor: FEEL_COLOR[dim] }]} />
        <AppText weight="semibold" style={styles.flex}>
          {copy.feel.dims[dim]}
        </AppText>
        <AppText weight="semibold" tone={change !== null && change >= 0.5 ? 'accent' : 'muted'} testID={`lab-result-${dim}-change`}>
          {change === null ? '' : change === 0 ? copy.feel.noChange : copy.feel.changeBy(change)}
        </AppText>
      </View>
      {result.against ? (
        <View style={styles.barRow}>
          <AppText variant="caption" tone="secondary" style={styles.barLabel}>
            {copy.feel.beforeLabel}
          </AppText>
          <View style={styles.barTrack}>
            <Animated.View style={[styles.barFill, styles.barBefore, { width: bar(r.before) }]} />
          </View>
          <AppText variant="caption" weight="semibold" style={styles.barValue}>
            {r.before === null ? '' : String(r.before)}
          </AppText>
        </View>
      ) : null}
      <View style={styles.barRow}>
        <AppText variant="caption" tone="secondary" style={styles.barLabel}>
          {copy.feel.duringLabel}
        </AppText>
        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, { backgroundColor: FEEL_COLOR[dim], width: bar(r.during) }]} />
        </View>
        <AppText variant="caption" weight="semibold" style={styles.barValue}>
          {r.during === null ? '' : String(r.during)}
        </AppText>
      </View>
    </View>
  );
}

function VerdictStamp({ result }: { result: LabResult }) {
  const reduceMotion = useReduceMotion();
  const [stamp] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const anim = Animated.sequence([
      Animated.delay(duration.labReveal),
      Animated.spring(stamp, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, stamp]);
  const name = copy.feel.experiments[result.key].name;
  const v = copy.feel.verdictBody;
  const body =
    result.verdict === 'keeper'
      ? result.best
        ? v.keeper(name, copy.feel.dimWords[result.best])
        : v.flat(name)
      : result.verdict === 'mixed'
        ? v.mixed(name)
        : result.verdict === 'flat'
          ? v.flat(name)
          : v.thin(name);
  return (
    <Animated.View style={{ opacity: stamp, transform: [{ scale: stamp.interpolate({ inputRange: [0, 1], outputRange: [size.feelPopScale, 1] }) }] }}>
      <AppText variant="headline" weight="bold" tone={result.verdict === 'keeper' ? 'gold' : 'default'} testID="lab-verdict">
        {copy.feel.verdicts[result.verdict]}
      </AppText>
      <AppText testID="lab-verdict-body">{body}</AppText>
    </Animated.View>
  );
}

function PatternCard({ pattern, onTest }: { pattern: FeelPattern; onTest: (() => void) | null }) {
  const dim = copy.feel.dimWords[pattern.dim];
  return (
    <Card testID={`lab-pattern-${pattern.key}`}>
      <View style={styles.resultHead}>
        <View style={[styles.dimDot, { backgroundColor: FEEL_COLOR[pattern.dim] }]} />
        <AppText weight="semibold" style={styles.flex}>
          {copy.feel.patternNames[pattern.key]}
        </AppText>
        <AppText weight="semibold" tone="accent">
          {`${copy.feel.dims[pattern.dim]} ${copy.feel.changeBy(pattern.diff)}`}
        </AppText>
      </View>
      <AppText>{copy.feel.patternLine(copy.feel.patternOn[pattern.key], dim, pattern.withAvg, pattern.withoutAvg)}</AppText>
      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { backgroundColor: FEEL_COLOR[pattern.dim], width: `${Math.round((pattern.withAvg / FEEL_MAX) * 100)}%` }]} />
        </View>
        <AppText variant="caption" weight="semibold" style={styles.barValue}>
          {String(pattern.withAvg)}
        </AppText>
      </View>
      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, styles.barBefore, { width: `${Math.round((pattern.withoutAvg / FEEL_MAX) * 100)}%` }]} />
        </View>
        <AppText variant="caption" weight="semibold" style={styles.barValue}>
          {String(pattern.withoutAvg)}
        </AppText>
      </View>
      <AppText variant="caption" tone="secondary">
        {copy.feel.patternDays(pattern.withDays, pattern.withoutDays)}
      </AppText>
      {onTest ? <TextLink inline testID={`lab-pattern-${pattern.key}-test`} label={copy.feel.testIt} onPress={onTest} /> : null}
    </Card>
  );
}

export function LabScreen() {
  useTried('feel');
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const feel = useFeel();
  const feelGood = useFeelGood();
  const checkins = useCheckins();
  const [shown, setShown] = useState<LabResult | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    track('lab_opened');
  }, []);

  if (!profile) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen />;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const now = feelNow({
    checks: feel.checks,
    runs: feel.runs,
    meals: [...merged.meals.values()],
    workouts: [...merged.workouts.values()],
    checkins,
    nights: nightsOf(feelGood.days),
    timeZone,
    today,
    proteinTargetG: state.targets.proteinG,
    fiberTargetG: fiberTargetG(state.targets.maintainCalories, profile.pregnantOrBreastfeeding),
  });
  const lab = now.lab;
  const running = lab && !lab.finished ? lab : null;
  const ready = lab && lab.finished && !shown ? lab : null;
  const weekChecks = feel.checks.filter((c) => c.date > addDays(today, -7)).length;

  function start(key: LabKey) {
    playHaptic('stepDone');
    playSound('open');
    setShown(null);
    setNote(copy.feel.started(copy.feel.experiments[key].name));
    void startLab(key, today);
  }

  function reveal(progress: LabProgress) {
    const result = labResult(progress.run, now.days, feel.checks);
    setShown(result);
    setNote(null);
    if (result.verdict === 'keeper') {
      playHaptic('proteinWin');
      playSound('badge');
    } else {
      playHaptic('milestone');
      playSound('quest');
    }
    void seeLab(progress.run.start, now.days);
  }

  const picker = !running && !ready;
  const order: LabKey[] = picker ? [now.suggest, ...LAB_KEYS.filter((k) => k !== now.suggest)] : [];
  const hinted = now.patterns.find((p) => p.key === now.suggest) ?? null;

  return (
    <Screen
      back={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      leaveID="lab-back"
      pageName={copy.feel.title}
    >
      <PlateView colors={gradient.lab} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {copy.feel.kicker}
            </AppText>
            <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header" testID="lab-title">
              {copy.feel.title}
            </AppText>
          </View>
          <Beaker />
        </View>
        <AppText tone="onPrimary">{copy.feel.intro}</AppText>
        <AppText variant="small" weight="semibold" tone="onPrimary" testID="lab-week-checks">
          {copy.feel.checksWeek(weekChecks)}
        </AppText>
      </PlateView>

      {note ? (
        <FadeIn>
          <AppText weight="semibold" tone="accent" testID="lab-note">
            {note}
          </AppText>
        </FadeIn>
      ) : null}

      {running ? (
        <Card testID="lab-current">
          <AppText variant="small" weight="semibold" tone="swap">
            {copy.feel.dayOf(running.dayNumber, LAB_DAYS)}
          </AppText>
          <AppText variant="title" weight="bold" testID="lab-current-name">
            {copy.feel.experiments[running.run.key].name}
          </AppText>
          <AppText tone="secondary">{copy.feel.experiments[running.run.key].what}</AppText>
          <View style={styles.tubes}>
            {running.days.map((d, i) => (
              <Tube key={d.date} day={d} index={i} weekday={isoWeekday(d.date)} />
            ))}
          </View>
          <AppText weight="semibold" tone={running.days.find((d) => d.today)?.did ? 'accent' : 'default'} testID="lab-today">
            {running.days.find((d) => d.today)?.did ? copy.feel.todayDone : copy.feel.todayNotYet(copy.feel.experiments[running.run.key].what.toLowerCase())}
          </AppText>
          <AppText variant="small" tone="secondary" testID="lab-felt">
            {`${copy.feel.habitDays(running.doneDays)}. ${copy.feel.feltDays(running.feltDays, running.dayNumber)}.`}
          </AppText>
          <AppText variant="small" tone="secondary">
            {copy.feel.moreChecks}
          </AppText>
          <TextLink
            inline
            tone="muted"
            testID="lab-stop"
            label={copy.feel.stop}
            onPress={() => {
              setNote(copy.feel.stopped);
              void stopLab(today);
            }}
          />
        </Card>
      ) : null}

      {ready ? (
        <Card testID="lab-ready" raised>
          <LinearGradient colors={gradient.labResult} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.readyBadge}>
            <Icon name="flask" tint={color.onPrimary} />
          </LinearGradient>
          <AppText variant="title" weight="bold">
            {copy.feel.readyTitle}
          </AppText>
          <AppText>{copy.feel.readyBody(copy.feel.experiments[ready.run.key].name)}</AppText>
          <PrimaryButton testID="lab-reveal" label={copy.feel.seeResult} onPress={() => reveal(ready)} />
        </Card>
      ) : null}

      {shown ? (
        <Card testID="lab-result" raised={shown.verdict === 'keeper'}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.feel.experiments[shown.key].name}
          </AppText>
          <VerdictStamp result={shown} />
          {shown.against ? (
            <AppText variant="small" tone="secondary" testID="lab-against">
              {copy.feel.against[shown.against]}
            </AppText>
          ) : null}
          {FEEL_DIMS.map((dim, i) => (
            <ResultRow key={dim} dim={dim} result={shown} index={i} />
          ))}
          <AppText variant="small" tone="secondary">
            {copy.feel.habitDays(shown.doneDays)}
          </AppText>
          <View style={styles.links}>
            <TextLink inline testID="lab-again" label={copy.feel.runAgain} onPress={() => start(shown.key)} />
            <TextLink
              inline
              testID="lab-another"
              label={copy.feel.tryAnother}
              onPress={() => {
                setShown(null);
                setNote(null);
              }}
            />
          </View>
        </Card>
      ) : null}

      {picker && !shown ? (
        <Section title={copy.feel.pickTitle} line={copy.feel.pickBody}>
          {order.map((key, i) => {
            const ex = copy.feel.experiments[key];
            const suggested = i === 0;
            return (
              <FadeIn key={key} delayMs={i * duration.legalStagger}>
                <Card testID={`lab-pick-${key}`}>
                  {suggested ? (
                    <AppText variant="small" weight="semibold" tone="accent" testID="lab-suggested">
                      {copy.feel.suggested}
                    </AppText>
                  ) : null}
                  <View style={styles.pickHead}>
                    <View style={styles.flex}>
                      <AppText variant="bodyLarge" weight="semibold">
                        {ex.name}
                      </AppText>
                      <AppText>{ex.what}</AppText>
                    </View>
                    {suggested ? null : (
                      <Pressable
                        testID={`lab-start-${key}`}
                        accessibilityRole="button"
                        accessibilityLabel={copy.feel.startOne(ex.name)}
                        hitSlop={size.hitSlop}
                        onPress={() => start(key)}
                        style={({ pressed }) => [styles.go, { opacity: pressed ? opacity.pressed : opacity.full }]}
                      >
                        <Icon name="play" tint={color.accent} small />
                      </Pressable>
                    )}
                  </View>
                  <AppText variant="small" tone="secondary">
                    {ex.why}
                  </AppText>
                  {suggested && hinted ? (
                    <AppText variant="small" weight="semibold" tone="accent" testID="lab-hint">
                      {copy.feel.hint(copy.feel.dimWords[hinted.dim])}
                    </AppText>
                  ) : null}
                  {suggested ? (
                    <View style={styles.start}>
                      <PrimaryButton testID={`lab-start-${key}`} label={copy.feel.start} onPress={() => start(key)} />
                    </View>
                  ) : null}
                </Card>
              </FadeIn>
            );
          })}
        </Section>
      ) : null}

      <Section title={copy.feel.patternsTitle} line={copy.feel.patternsBody}>
      {now.patterns.length > 0 ? (
        now.patterns.map((p) => (
          <PatternCard key={p.key} pattern={p} onTest={!running && !ready && p.key !== 'good_sleep' ? () => start(p.key as LabKey) : null} />
        ))
      ) : (
        <Card testID="lab-patterns-empty">
          <AppText>{now.feltDays < PATTERN_NEED_DAYS ? copy.feel.patternsEmpty(now.feltDays, PATTERN_NEED_DAYS) : copy.feel.patternsNone}</AppText>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { backgroundColor: color.feelMood, width: `${Math.round(Math.min(1, now.feltDays / PATTERN_NEED_DAYS) * 100)}%` }]} />
          </View>
        </Card>
      )}
      </Section>

      {now.past.length > 0 ? (
        <Section title={copy.feel.pastTitle}>
          <Card testID="lab-past">
            {now.past.map((r) => {
              const outcome = r.outcome;
              return (
                <View key={r.start} style={styles.pastRow}>
                  <Icon name={outcome?.verdict === 'keeper' ? 'trophy' : 'flask-outline'} tint={outcome?.verdict === 'keeper' ? color.gold : color.feelMood} small />
                  <AppText variant="small" style={styles.flex}>
                    {copy.feel.pastLine(copy.feel.experiments[r.key].name, shortDate(r.start), outcome ? copy.feel.verdicts[outcome.verdict] : copy.feel.verdicts.thin)}
                  </AppText>
                  {outcome?.best && outcome.change !== null ? (
                    <AppText variant="small" weight="semibold" tone="accent">
                      {copy.feel.pastBest(copy.feel.dims[outcome.best], outcome.change)}
                    </AppText>
                  ) : null}
                </View>
              );
            })}
          </Card>
        </Section>
      ) : null}

      <Section title={copy.feel.howTitle}>
        <AppText variant="small" tone="secondary">
          {copy.feel.how}
        </AppText>
      </Section>
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  hero: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  beaker: {
    width: size.labBeaker,
    height: size.labBeaker,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.onPrimarySoft,
  },
  rise: {
    position: 'absolute',
    bottom: spacing.sm,
    width: size.labBubbleDot,
    height: size.labBubbleDot,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimary,
  },
  tubes: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm },
  tubeCol: { alignItems: 'center', gap: spacing.xs },
  tube: {
    width: size.labTubeWidth,
    height: size.labTubeHeight,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.labGlassEdge,
    backgroundColor: color.labGlass,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  tubeToday: { borderColor: color.feelMood },
  tubeFill: { width: '100%', overflow: 'hidden' },
  feltDot: {
    position: 'absolute',
    top: spacing.xs,
    width: size.labBubbleDot,
    height: size.labBubbleDot,
    borderRadius: radius.pill,
    backgroundColor: color.feelEnergy,
  },
  readyBadge: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  resultRow: { gap: spacing.xs },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dimDot: { width: size.gardenDot, height: size.gardenDot, borderRadius: radius.pill },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: size.gardenWeekLabel / 2 },
  barTrack: { flex: 1, height: size.labBar, borderRadius: radius.pill, backgroundColor: color.labGlass, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  barBefore: { backgroundColor: color.labGlassEdge },
  barValue: { width: size.touchMin, textAlign: 'right' },
  pickHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  go: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderColor: color.borderGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  start: { paddingTop: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
