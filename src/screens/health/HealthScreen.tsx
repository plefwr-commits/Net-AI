// The Health hub (Stage 11): a health score, then advanced measurements, said
// simply, all worked out from this person's body and logs (no request), with
// tap-to-fill water glasses. Cards come in the order of
// what matters most to them; each shows a number, how it's doing and what it
// means, and a tap opens how it's worked out.

import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { daysBetween, toAppDay } from '@core/days.ts';
import { cycleNow } from '@core/cycle.ts';
import type { LocalDate } from '@core/types.ts';
import { LAB_DAYS } from '@core/feel.ts';
import { computeHealth, type Health, type HealthKey, healthOrder, healthScore, type HealthStatus } from '@core/health.ts';
import { kgToLb } from '@core/units.ts';

import { track } from '@/analytics/index.ts';
import { AppText } from '@/components/AppText.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { IconTile } from '@/components/IconTile.tsx';
import { LinkGroup, LinkRow } from '@/components/LinkRow.tsx';
import { Screen } from '@/components/Screen.tsx';
import { ScreenHeader } from '@/components/ScreenHeader.tsx';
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
import { color, radius, size, spacing } from '@/theme/tokens.ts';

import { currentRun, useFeel } from '@/feel/feel.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { useGlp1Now } from '@/glp1/glp1Now.ts';
import { useReportPrefs } from '@/report/reportPrefs.ts';
import { shortDay, weekdayDay } from '@/report/reportView.ts';

import { ScoreCard } from './ScoreCard.tsx';

const MINUTE_MS = 60_000;

/** Each measure's icon, and the color of its bar (color lives in the data). */
const LOOK: Record<HealthKey, { icon: IconName; tint: string }> = {
  energy: { icon: 'flame-outline', tint: color.energy },
  protein: { icon: 'barbell-outline', tint: color.protein },
  active: { icon: 'flash-outline', tint: color.workout },
  perMeal: { icon: 'restaurant-outline', tint: color.protein },
  rhythm: { icon: 'time-outline', tint: color.swap },
  weight: { icon: 'body-outline', tint: color.accent },
  water: { icon: 'water-outline', tint: color.swap },
};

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

function cardText(key: HealthKey, h: Health, profile: Profile): CardText {
  const imperial = profile.unitPreference === 'imperial';
  const t = copy.health;
  switch (key) {
    case 'energy':
      return { value: t.energyValue(h.energy.restKcal), line: t.energyLine(h.energy.dayKcal), how: t.energyHow, status: 'info', progress: null };
    case 'protein':
      return {
        value: t.proteinValue(h.protein.averagePerKg),
        line: t.proteinLine(h.protein.averagePerKg, h.protein.targetPerKg),
        how: t.proteinHow,
        status: h.protein.status,
        progress: h.protein.averagePerKg === null ? null : Math.min(1, h.protein.averagePerKg / h.protein.targetPerKg),
        note: h.protein.older ? t.proteinOlder : undefined,
      };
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
function Glasses({ date, target, imperial }: { date: string; target: number; imperial: boolean }) {
  const glasses = useWater(date);
  return (
    <View style={styles.glassesWrap}>
      <View style={styles.glasses}>
        {Array.from({ length: target }, (_, i) => {
          const full = i < glasses;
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
      <AppText variant="small" weight="semibold" tone={glasses >= target ? 'accent' : 'default'} testID="water-count">
        {glasses >= target ? copy.health.hydrated : copy.health.glasses(glasses, target, imperial)}
      </AppText>
    </View>
  );
}

function HealthCard({ id, text, open, onToggle, children }: { id: HealthKey; text: CardText; open: boolean; onToggle: () => void; children?: React.ReactNode }) {
  const look = LOOK[id];
  return (
    <Pressable
      testID={`health-${id}`}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      accessibilityLabel={`${copy.health.titles[id]}: ${text.value}. ${text.line}`}
      onPress={onToggle}
      style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
    >
      <View style={styles.cardTop}>
        <IconTile name={look.icon} />
        <AppText variant="small" weight="semibold" tone="secondary" style={styles.flex}>
          {copy.health.titles[id]}
        </AppText>
        {copy.health.status[text.status] ? (
          <View style={styles.status}>
            <AppText variant="caption" weight="semibold" tone={STATUS_TONE[text.status]} testID={`health-${id}-status`}>
              {copy.health.status[text.status]}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="title" weight="bold" testID={`health-${id}-value`}>
        {text.value}
      </AppText>
      {text.progress !== null ? (
        <View style={styles.track}>
          <View style={[styles.fill, { backgroundColor: look.tint, width: `${Math.max(4, Math.round(text.progress * 100))}%` }]} />
        </View>
      ) : null}
      <AppText tone="secondary" testID={`health-${id}-line`}>
        {text.line}
      </AppText>
      {text.note ? (
        <AppText variant="small" weight="semibold" tone="accent">
          {text.note}
        </AppText>
      ) : null}
      {children}
      {open ? (
        <View style={styles.how} testID={`health-${id}-how`}>
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.health.how}
          </AppText>
          <AppText variant="small">{text.how}</AppText>
        </View>
      ) : (
        <View style={styles.more}>
          <AppText variant="small" weight="semibold" tone="accent">
            {copy.health.how}
          </AppText>
          <Icon name="chevron-down" tint={color.accent} small />
        </View>
      )}
    </Pressable>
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
function ReportEntry({ today, timeZone }: { today: LocalDate; timeZone: string }) {
  const prefs = useReportPrefs();
  const t = copy.report;
  const visit = prefs.visit !== null && prefs.visit >= today ? prefs.visit : null;
  const line = visit === today ? t.entryVisitToday : visit ? t.entryVisit(weekdayDay(visit)) : prefs.lastMadeAt ? t.lastMade(shortDay(toAppDay(prefs.lastMadeAt, timeZone).date)) : t.entryLine;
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

export function HealthScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const data = useHomeData();
  const waiting = useWaitingForHome();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const [open, setOpen] = useState<HealthKey | null>(null);

  const day = toAppDay(nowMs, timeZone).date;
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
  const score = healthScore({
    profile,
    today,
    days: merged.days,
    meals: [...merged.meals.values()],
    workouts: [...merged.workouts.values()],
    timeZone,
    focus: profile.focus,
  });
  const imperial = profile.unitPreference === 'imperial';
  const glassTarget = glassesFor(health.water.ml, imperial);

  return (
    <Screen tab={inTab}>
      <ScreenHeader title={copy.health.title(profile.displayName)} line={copy.health.subtitle} testID="health-title">
        {profile.pregnantOrBreastfeeding ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="health-pregnant">
            {copy.health.pregnantNote}
          </AppText>
        ) : null}
      </ScreenHeader>
      <ScoreCard score={score} />
      <LinkGroup>
        <LabEntry today={today} />
        <Glp1Entry done={glp1.glp1.on ? glp1.now.shield.done.length : null} full={glp1.now.shield.full} />
        {profile.pregnantOrBreastfeeding ? null : <CycleEntry today={today} />}
        <ReportEntry today={today} timeZone={timeZone} />
      </LinkGroup>
      {order.map((key) => (
        <HealthCard
          key={key}
          id={key}
          text={cardText(key, health, profile)}
          open={open === key}
          onToggle={() => {
            playHaptic('select');
            if (open !== key) track('health_detail_opened', { metric: key });
            setOpen(open === key ? null : key);
          }}
        >
          {key === 'water' ? <Glasses date={today} target={glassTarget} imperial={imperial} /> : null}
        </HealthCard>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  more: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  status: { borderRadius: radius.pill, backgroundColor: color.surfaceRaised, paddingHorizontal: spacing.sm + spacing.xxs, paddingVertical: spacing.xxs },
  track: { height: size.pageDot, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  how: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
  glassesWrap: { gap: spacing.sm },
  glasses: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  glass: {
    width: size.touchMin - spacing.xs,
    height: size.touchMin - spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.swap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassFull: { backgroundColor: color.swap },
});
