// The Health hub (Stage 11): a health score, then advanced measurements, said
// simply, all worked out from this person's body and logs (no request), with
// tap-to-fill water glasses. The measurements are one short list, in the order of
// what matters most to them: each shows its number and how it's doing, and a tap
// opens what it means and how it's worked out.

import { Redirect, router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { daysBetween, toAppDay } from '@core/days.ts';
import { cycleNow } from '@core/cycle.ts';
import type { LocalDate } from '@core/types.ts';
import { LAB_DAYS } from '@core/feel.ts';
import { type HelpTopic, helpTopicsFor } from '@core/feelGood.ts';
import { computeHealth, type Health, type HealthKey, healthOrder, type HealthStatus } from '@core/health.ts';
import { NUTRIENTS_SAID_FROM } from '@core/nutrients.ts';
import { KG_PER_LB, kgToLb } from '@core/units.ts';
import { currentTest, testNow } from '@core/weekTest.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { HoldingScreen } from '@/components/Holding.tsx';
import { copy, formatClock } from '@/copy/en-US.ts';
import { useHomeData, useWaitingForHome } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { glassesFor, loadWater, setGlasses, useWater } from '@/health/water.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';
import { colorMap } from '@/theme/perLook.ts';
import { VisitRow } from '@/screens/visit/VisitLink.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { currentRun, useFeel } from '@/feel/feel.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { chosenTopics, feelGoodOn, healthTopics, isExpecting, useFeelGood } from '@/feelGood/feelGood.ts';
import { type FoodsToday, useFoodsNow } from '@/feelGood/useFoodsNow.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { useNewHere } from '@/firstWeek/firstWeek.ts';
import { appScore, daysToScore } from '@/health/score.ts';
import { useKind } from '@/kind/kind.ts';
import { openTopic } from '@/screens/feelGood/openTopic.ts';
import { openTest, testStatus } from '@/screens/why/TestParts.tsx';
import { openWhy } from '@/screens/why/WhyLink.tsx';
import { useWeekTests } from '@/why/weekTests.ts';
import { TOPIC_ICON, topicLine } from '@/screens/feelGood/parts.tsx';
import { useGlp1Now } from '@/glp1/glp1Now.ts';
import { useReportPrefs } from '@/report/reportPrefs.ts';
import { shortDay, weekdayDay } from '@/report/reportView.ts';

import { ScoreCard } from './ScoreCard.tsx';

const MINUTE_MS = 60_000;

/** Each measure's icon, and the color of its bar (color lives in the data). */
const LOOK: Record<HealthKey, { icon: IconName; tint: string }> = colorMap(() => ({
  energy: { icon: 'flame-outline', tint: color.energy },
  protein: { icon: 'barbell-outline', tint: color.protein },
  active: { icon: 'flash-outline', tint: color.workout },
  perMeal: { icon: 'restaurant-outline', tint: color.protein },
  rhythm: { icon: 'time-outline', tint: color.swap },
  weight: { icon: 'body-outline', tint: color.accent },
  water: { icon: 'water-outline', tint: color.swap },
}));

const STATUS_TONE: Record<HealthStatus, 'accent' | 'protein' | 'muted'> = {
  great: 'accent',
  good: 'accent',
  building: 'protein',
  none: 'muted',
  info: 'muted',
};

interface CardText {
  value: string;
  line: string;
  how: string;
  status: HealthStatus;
  /** 0..1 for a bar, or null for none. */
  progress: number | null;
  note?: string;
}

/** Grams per kilo said per pound, to two places: small numbers, so one place would round the difference away. */
function perPound(perKg: number): number {
  return Math.round(perKg * KG_PER_LB * 100) / 100;
}

function cardText(key: HealthKey, h: Health, profile: Profile): CardText {
  const imperial = profile.unitPreference === 'imperial';
  const t = copy.health;
  switch (key) {
    case 'energy':
      return { value: t.energyValue(h.energy.restKcal), line: t.energyLine(h.energy.dayKcal), how: t.energyHow, status: 'info', progress: null };
    case 'protein': {
      const unit = imperial ? copy.setup.unitLb : copy.setup.unitKg;
      const per = (perKg: number) => (imperial ? perPound(perKg) : perKg);
      const average = h.protein.averagePerKg === null ? null : per(h.protein.averagePerKg);
      return {
        value: t.proteinValue(average, unit),
        line: t.proteinLine(average, per(h.protein.targetPerKg), unit),
        how: t.proteinHow(per(1.6), per(1.2), unit),
        status: h.protein.status,
        progress: h.protein.averagePerKg === null ? null : Math.min(1, h.protein.averagePerKg / h.protein.targetPerKg),
        note: h.protein.older ? t.proteinOlder(per(1.2), unit) : undefined,
      };
    }
    case 'active':
      return {
        value: t.activeValue(h.active.minutes, h.active.goal),
        line: t.activeLine(h.active.minutes, h.active.goal),
        how: t.activeHow,
        status: h.active.status,
        progress: h.active.progress,
      };
    case 'perMeal':
      return {
        value: t.perMealValue(h.perMeal.hits, h.perMeal.meals),
        line: t.perMealLine(h.perMeal.hits, h.perMeal.meals, h.perMeal.averageG),
        how: t.perMealHow,
        status: h.perMeal.status,
        progress: h.perMeal.meals > 0 ? h.perMeal.hits / h.perMeal.meals : null,
      };
    case 'rhythm':
      return {
        value: t.rhythmValue(h.rhythm?.windowHours ?? null),
        line: t.rhythmLine(h.rhythm ? formatClock(h.rhythm.firstMinutes) : null, h.rhythm ? formatClock(h.rhythm.lastMinutes) : null),
        how: t.rhythmHow,
        status: h.rhythm ? 'info' : 'none',
        progress: null,
      };
    case 'weight': {
      const w = h.weight!;
      const fmt = (kg: number) => (imperial ? String(Math.round(kgToLb(kg))) : String(Math.round(kg)));
      return {
        value: t.weightValue(fmt(w.minKg), fmt(w.maxKg), imperial ? copy.setup.unitLb : copy.setup.unitKg),
        line: t.weightLine(w.bmi, w.inside),
        how: t.weightHow,
        status: 'info',
        progress: null,
      };
    }
    case 'water':
      return { value: t.waterValue(h.water.ml, imperial), line: t.waterLine(h.water.workoutMl, imperial), how: t.waterHow, status: 'info', progress: null };
  }
}

/** Today's water: tap a glass to fill up to it, tap the last full one to empty it. */
const GLASSES_ACROSS = 7;

/** The glasses in even rows (10 is five and five), so no row trails off. */
function glassRows(target: number): number[][] {
  const rows = Math.max(1, Math.ceil(target / GLASSES_ACROSS));
  const across = Math.ceil(target / rows);
  return Array.from({ length: rows }, (_, r) => Array.from({ length: across }, (__, c) => r * across + c));
}

function Glasses({ date, target, imperial }: { date: string; target: number; imperial: boolean }) {
  const glasses = useWater(date);
  return (
    <View style={styles.glassesWrap}>
      {glassRows(target).map((row) => (
        <View key={row[0]} style={styles.glasses}>
          {row.map((i) => {
            const full = i < glasses;
            // A last row that's one short keeps its glasses the size of the others.
            if (i >= target) return <View key={i} style={styles.glassGap} />;
            return (
              <Pressable
                key={i}
                testID={`glass-${i}`}
                accessibilityRole="button"
                accessibilityLabel={copy.health.glassLabel(i + 1, full, imperial)}
                hitSlop={size.hitSlop / 3}
                onPress={() => {
                  const next = full && i === glasses - 1 ? i : i + 1;
                  if (next > glasses) {
                    playHaptic(next === target ? 'stepDone' : 'tick');
                    if (next === target) playSound('quest');
                  } else playHaptic('tick');
                  void setGlasses(date, next, target);
                }}
                style={[styles.glass, full && styles.glassFull]}
              >
                <Icon name={full ? 'water' : 'water-outline'} tint={full ? color.onPrimary : color.swap} />
              </Pressable>
            );
          })}
        </View>
      ))}
      <AppText variant="small" weight="semibold" tone={glasses >= target ? 'accent' : 'default'} testID="water-count">
        {glasses >= target ? copy.health.hydrated : copy.health.glasses(glasses, target, imperial)}
      </AppText>
    </View>
  );
}

/** One measurement: a row in the list, with its number and how it's doing. A tap opens what it means and how it's worked out. */
function HealthMeasure({ id, text, open, first, onToggle }: { id: HealthKey; text: CardText; open: boolean; first: boolean; onToggle: () => void }) {
  const look = LOOK[id];
  const status = copy.health.status[text.status];
  return (
    <Pressable
      testID={`health-${id}`}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      accessibilityLabel={`${copy.health.titles[id]}: ${text.value || status}. ${text.line}`}
      onPress={onToggle}
      style={({ pressed }) => [styles.measure, first ? null : styles.ruled, pressed ? styles.cardPressed : null]}
    >
      <View style={styles.cardTop}>
        <IconTile name={look.icon} />
        <View style={styles.measureText}>
          <AppText variant="small" tone="secondary">
            {copy.health.titles[id]}
          </AppText>
          {text.value ? (
            // The number and how it's doing share a line above the bar, so neither squeezes the title.
            <View style={styles.reading}>
              <AppText variant="bodyLarge" weight="bold" testID={`health-${id}-value`}>
                {text.value}
              </AppText>
              {status && text.status !== 'none' ? (
                <AppText variant="caption" weight="semibold" tone={STATUS_TONE[text.status]} testID={`health-${id}-status`}>
                  {status}
                </AppText>
              ) : null}
            </View>
          ) : (
            <AppText weight="semibold" tone="muted" testID={`health-${id}-status`}>
              {status}
            </AppText>
          )}
          {text.progress !== null ? (
            <View style={styles.track}>
              <View style={[styles.fill, { backgroundColor: look.tint, width: `${text.progress > 0 ? Math.max(4, Math.round(text.progress * 100)) : 0}%` }]} />
            </View>
          ) : null}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
      </View>
      {open ? <Meaning id={id} text={text} /> : null}
    </Pressable>
  );
}

/** What a number means for this person, then how it's worked out. */
function Meaning({ id, text }: { id: HealthKey; text: CardText }) {
  return (
    <>
      <AppText testID={`health-${id}-line`}>{text.line}</AppText>
      {text.note ? (
        <AppText variant="small" weight="semibold" tone="accent">
          {text.note}
        </AppText>
      ) : null}
      <View style={styles.how} testID={`health-${id}-how`}>
        <AppText variant="small" weight="semibold" tone="accent">
          {copy.health.how}
        </AppText>
        <AppText variant="small">{text.how}</AppText>
      </View>
    </>
  );
}

/** Water is the one you do here, so it keeps its own card with the glasses on it. */
function WaterCard({ text, open, onToggle, children }: { text: CardText; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Pressable
        testID="health-water"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        accessibilityLabel={`${copy.health.titles.water}: ${text.value}. ${text.line}`}
        onPress={onToggle}
        style={styles.cardTop}
      >
        <IconTile name={LOOK.water.icon} />
        <View style={styles.measureText}>
          <AppText variant="small" tone="secondary">
            {copy.health.titles.water}
          </AppText>
          <AppText variant="bodyLarge" weight="bold" testID="health-water-value">
            {text.value}
          </AppText>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} tint={color.textMuted} small />
      </Pressable>
      {children}
      {open ? <Meaning id="water" text={text} /> : null}
    </View>
  );
}

/** Stage 44: the way into the Food and feel lab, with the experiment's day when one is running. */
function LabEntry({ today }: { today: string }) {
  const feel = useFeel();
  const run = currentRun(feel.runs, today);
  const day = run ? daysBetween(run.start, today) + 1 : 0;
  const line = !run ? copy.feel.entryLine : day > LAB_DAYS ? copy.feel.resultReady : `${copy.feel.labDay(day, LAB_DAYS)}: ${copy.feel.experiments[run.key].name}`;
  const ready = run !== null && day > LAB_DAYS;
  return (
    <LinkRow
      testID="health-lab"
      icon="flask-outline"
      iconTone={ready ? 'accent' : 'default'}
      title={copy.feel.title}
      line={line}
      lineTone={ready ? 'accent' : 'secondary'}
      lineTestID="health-lab-line"
      accessibilityHint={copy.feel.openLab}
      onPress={() => router.push('/lab')}
    />
  );
}

/** Stage 46: the way into the GLP-1 companion, with today's shield once it's on. */
function Glp1Entry({ done, full }: { done: number | null; full: boolean }) {
  const glp1 = useGlp1();
  const on = glp1.on && glp1.form !== null && done !== null;
  return (
    <LinkRow
      testID="health-glp1"
      icon="shield-checkmark-outline"
      iconTone={on && full ? 'accent' : 'default'}
      title={copy.glp1.title}
      line={!on ? copy.glp1.entryOff : full ? copy.glp1.entryFull : copy.glp1.entryOn(done ?? 0)}
      lineTone={on && full ? 'accent' : 'secondary'}
      lineTestID="health-glp1-line"
      accessibilityHint={copy.glp1.open}
      onPress={() => router.push('/glp1')}
    />
  );
}

/** Stage 47: the way into cycle-aware mode, with today's day and phase once it's on. */
function CycleEntry({ today }: { today: LocalDate }) {
  const cycle = useCycle();
  const now = cycle.on ? cycleNow({ starts: cycle.starts, cycleDays: cycle.cycleDays, periodDays: cycle.periodDays, today }) : null;
  const t = copy.cycle;
  return (
    <LinkRow
      testID="health-cycle"
      icon="sync-outline"
      title={t.title}
      line={now ? t.entryOn(now.day, t.phases[now.phase]) : cycle.on ? t.entrySetUp : t.entryOff}
      lineTestID="health-cycle-line"
      accessibilityHint={t.open}
      onPress={() => router.push('/cycle')}
    />
  );
}

/** Stage 51: the way into the report for a dietitian, doctor or trainer, with the next visit once there is one. */
function ReportEntry({ today, timeZone, beside }: { today: LocalDate; timeZone: string; /** The page for her doctor's visit is on this tab too. */ beside: boolean }) {
  const prefs = useReportPrefs();
  const t = copy.report;
  // One visit is said once: on the row it was set from.
  const visit = prefs.visit !== null && prefs.visit >= today && !(beside && prefs.visitPage) ? prefs.visit : null;
  const line =
    visit === today ? t.entryVisitToday : visit ? t.entryVisit(weekdayDay(visit)) : prefs.lastMadeAt ? t.lastMade(shortDay(toAppDay(prefs.lastMadeAt, timeZone).date)) : beside ? copy.visit.reportLine : t.entryLine;
  return (
    <LinkRow
      testID="health-report"
      icon="document-text-outline"
      iconTone={visit ? 'accent' : 'default'}
      title={t.entryTitle}
      line={line}
      lineTone={visit ? 'accent' : 'secondary'}
      lineTestID="health-report-line"
      accessibilityHint={t.open}
      onPress={() => router.push({ pathname: '/report', params: { from: 'health' } })}
    />
  );
}

/**
 * Women part 1 and 6: the pages of help they chose come first, then a minute for
 * themselves, and iron, calcium and fiber. The last row says what else there is.
 */
/** "Why do I feel like this?", with her 7 days on it while she's testing something. */
function WhyEntry({ foods }: { foods: FoodsToday }) {
  const { tests } = useWeekTests();
  const test = currentTest(tests);
  if (!test) return <LinkRow testID="health-why" icon="search-outline" title={copy.why.open} line={copy.weekTest.rowLine} onPress={() => openWhy()} />;
  const now = testNow(test, { today: foods.today, feels: foods.data.days, days: [], breaths: new Set(), cycle: null });
  const ready = now.state === 'ready';
  return (
    <LinkRow
      testID="health-why"
      icon="flask-outline"
      iconTone={ready ? 'accent' : 'default'}
      title={copy.why.open}
      line={now.state === 'on' ? `${testStatus(now)}: ${copy.weekTest.changes[test.change].title}` : testStatus(now)}
      lineTone={ready ? 'accent' : 'secondary'}
      onPress={() => openTest()}
    />
  );
}

function FeelGoodEntries({ foods, topics, chosen, today }: { foods: FoodsToday; topics: readonly HelpTopic[]; chosen: boolean; today: LocalDate }) {
  const { week } = foods.now;
  const others = !chosen && helpTopicsFor(foods.profile).includes('perimenopause');
  return (
    <LinkGroup testID="health-feel-good">
      <WhyEntry foods={foods} />
      {topics.map((t) =>
        t === 'cycle' ? (
          <CycleEntry key={t} today={today} />
        ) : (
          <LinkRow key={t} testID={`health-topic-${t}`} icon={TOPIC_ICON[t]} title={copy.feelGood.topics[t].label} line={topicLine(t, foods.change, foods.baby.now)} onPress={() => openTopic(t)} />
        ),
      )}
      <LinkRow testID="health-for-you" icon="heart-circle-outline" title={copy.kind.title} line={copy.kind.rowLine} onPress={() => router.push('/for-you')} />
      <LinkRow
        testID="health-nutrients"
        icon="nutrition-outline"
        title={copy.feelGood.nutrientsTitle}
        line={week.loggedDays >= NUTRIENTS_SAID_FROM ? copy.feelGood.nutrientsRow(week.iron.daysHad, week.calcium.daysHad) : copy.feelGood.nutrientsRowEmpty}
        onPress={() => router.push('/nutrients')}
      />
      <VisitRow today={today} />
      <LinkRow
        testID="health-choose"
        icon="add-circle-outline"
        title={chosen ? copy.feelGood.helpChange : copy.feelGood.helpChoose}
        line={others ? copy.feelGood.helpOthers : undefined}
        onPress={() => router.push('/settings/feel-good')}
      />
    </LinkGroup>
  );
}

export function HealthScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const [open, setOpen] = useState<HealthKey | null>(null);
  const cycle = useCycle();
  const feelGood = useFeelGood();
  const foods = useFoodsNow();
  const kind = useKind();
  const lab = useFeel();
  const mornings = useCheckins();

  const day = toAppDay(nowMs, timeZone).date;
  const newHere = useNewHere(day);
  useEffect(() => {
    track('health_viewed');
  }, []);
  useEffect(() => {
    void loadWater(day);
  }, [day]);
  const home = profile ? homeNow(profile, data.server, ops, timeZone, nowMs) : null;
  const glp1 = useGlp1Now({
    profile: profile ?? { weightKg: 0, pregnantOrBreastfeeding: false, unitPreference: 'metric' },
    meals: home ? [...home.merged.meals.values()] : [],
    workouts: home ? [...home.merged.workouts.values()] : [],
    timeZone,
    today: day,
    proteinTargetG: home?.state.targets.proteinG ?? 0,
    maintainCalories: home?.state.targets.maintainCalories ?? 0,
  });

  if (!profile || !home) return <Redirect href="/" />;
  if (waiting) return <HoldingScreen title={copy.health.title(profile.displayName)} line={copy.health.subtitle} tab={inTab} />;

  const { merged } = home;
  const today = day;
  const health = computeHealth({
    profile,
    today,
    days: merged.days,
    meals: [...merged.meals.values()],
    workouts: [...merged.workouts.values()],
    timeZone,
  });
  const order = healthOrder(health, profile.focus);
  const imperial = profile.unitPreference === 'imperial';
  const glassTarget = glassesFor(health.water.ml, imperial);
  const toggle = (key: HealthKey) => {
    playHaptic('select');
    if (open !== key) track('health_detail_opened', { metric: key });
    setOpen(open === key ? null : key);
  };
  // Women part 6: with the check-in on, their cycle sits with the help they chose, near the top.
  const helpOn = feelGoodOn(feelGood.on, profile.sex);
  const options = helpTopicsFor(profile);
  const chosen = chosenTopics(feelGood.topics, options, cycle.on);
  const topics = helpOn ? healthTopics(chosen, options, profile.sex) : [];
  const score = appScore(
    {
      profile,
      today,
      days: merged.days,
      meals: [...merged.meals.values()],
      workouts: [...merged.workouts.values()],
      timeZone,
      focus: profile.focus,
    },
    helpOn && foods ? { foods: foods.now, prefs: foods.prefs, feels: feelGood.days, kind: kind.days, mornings, expecting: isExpecting(profile, feelGood.topics) } : null,
  );
  const cycleBelow = !profile.pregnantOrBreastfeeding && !topics.includes('cycle');
  const modeOn = glp1.glp1.on || (cycle.on && cycleBelow);
  const ways = (
    <LinkGroup>
      <Glp1Entry done={glp1.glp1.on ? glp1.now.shield.done.length : null} full={glp1.now.shield.full} />
      {cycleBelow ? <CycleEntry today={today} /> : null}
      {/* With the check-in on, tests live in "Why do I feel like this?". An experiment that was going keeps its way in. */}
      {helpOn && foods && !currentRun(lab.runs, today) ? null : <LabEntry today={today} />}
      <ReportEntry today={today} timeZone={timeZone} beside={helpOn && foods !== null} />
    </LinkGroup>
  );

  return (
    <Screen tab={inTab}>
      <ScreenHeader title={copy.health.title(profile.displayName)} line={copy.health.subtitle} testID="health-title">
        {profile.pregnantOrBreastfeeding ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="health-pregnant">
            {copy.health.pregnantNote}
          </AppText>
        ) : null}
      </ScreenHeader>
      <ScoreCard score={score} started={merged.days.length > 0 || merged.meals.size > 0} toGo={daysToScore(newHere, merged.days)} />
      {helpOn && foods ? (
        <Section title={copy.feelGood.helpTitle}>
          <FeelGoodEntries foods={foods} topics={topics} chosen={chosen.length > 0} today={today} />
        </Section>
      ) : null}
      {/* A mode that's on (a shield to fill, a phase) comes before the measurements; until then it waits below. */}
      {modeOn ? ways : null}
      <WaterCard text={cardText('water', health, profile)} open={open === 'water'} onToggle={() => toggle('water')}>
        <Glasses date={today} target={glassTarget} imperial={imperial} />
      </WaterCard>
      <View style={styles.list}>
        {order
          .filter((key) => key !== 'water')
          .map((key, i) => (
            <HealthMeasure key={key} id={key} first={i === 0} text={cardText(key, health, profile)} open={open === key} onToggle={() => toggle(key)} />
          ))}
      </View>
      {modeOn ? null : ways}
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    padding: spacing.lg + spacing.xs,
    borderRadius: radius.lg,
    borderWidth: size.hairline,
    borderColor: color.border,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  cardPressed: { backgroundColor: color.surfaceRaised },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  reading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.sm },
  track: { height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  how: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
  list: { borderRadius: radius.lg, borderWidth: size.hairline, borderColor: color.border, backgroundColor: color.surface, overflow: 'hidden' },
  measure: { gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  ruled: { borderTopWidth: size.hairline, borderTopColor: color.border },
  measureText: { flex: 1, gap: spacing.xxs },
  glassesWrap: { gap: spacing.sm },
  glasses: { flexDirection: 'row', gap: spacing.sm },
  glassGap: { flex: 1 },
  glass: {
    flex: 1,
    height: size.touchMin - spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassFull: { backgroundColor: color.swap },
}));
