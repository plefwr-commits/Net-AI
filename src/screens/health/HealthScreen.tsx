// The Health hub (Stage 11): a health score, then advanced measurements, said
// simply, all worked out from this person's body and logs (no request), with
// tap-to-fill water glasses. Cards come in the order of
// what matters most to them; each shows a number, how it's doing and what it
// means, and a tap opens how it's worked out.

import { LinearGradient } from 'expo-linear-gradient';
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
import { Screen } from '@/components/Screen.tsx';
import { copy, formatClock } from '@/copy/en-US.ts';
import { useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { glassesFor, loadWater, setGlasses, useWater } from '@/health/water.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';
import { color, gradient, opacity, radius, size, spacing, withOpacity } from '@/theme/tokens.ts';

import { currentRun, useFeel } from '@/feel/feel.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { useCycle } from '@/cycle/cycle.ts';
import { PHASE_COLOR } from '@/components/PhaseRing.tsx';
import { useGlp1Now } from '@/glp1/glp1Now.ts';
import { useReportPrefs } from '@/report/reportPrefs.ts';
import { shortDay, weekdayDay } from '@/report/reportView.ts';

import { ScoreCard } from './ScoreCard.tsx';

const MINUTE_MS = 60_000;

const LOOK: Record<HealthKey, { icon: IconName; colors: readonly [string, string]; tint: string }> = {
  energy: { icon: 'flame', colors: gradient.energy, tint: color.energy },
  protein: { icon: 'barbell', colors: gradient.protein, tint: color.protein },
  active: { icon: 'flash', colors: gradient.energy, tint: color.workout },
  perMeal: { icon: 'restaurant', colors: gradient.protein, tint: color.protein },
  rhythm: { icon: 'time', colors: gradient.swap, tint: color.swap },
  weight: { icon: 'body', colors: gradient.swap, tint: color.accent },
  water: { icon: 'water', colors: gradient.swap, tint: color.swap },
};

const STATUS_TONE: Record<HealthStatus, 'gold' | 'accent' | 'protein' | 'muted'> = {
  great: 'gold',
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
      <AppText variant="small" weight="extrabold" tone={glasses >= target ? 'accent' : 'default'} testID="water-count">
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
      style={({ pressed }) => [styles.card, { borderColor: withOpacity(look.tint, opacity.hairline * 2), opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={[withOpacity(look.tint, opacity.track), withOpacity(look.tint, opacity.none)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.cardTop}>
        <LinearGradient colors={look.colors} style={styles.icon}>
          <Icon name={look.icon} tint={color.onPrimary} />
        </LinearGradient>
        <AppText variant="small" weight="extrabold" style={styles.flex}>
          {copy.health.titles[id]}
        </AppText>
        {copy.health.status[text.status] ? (
          <View style={[styles.status, { borderColor: color[STATUS_TONE[text.status] === 'muted' ? 'border' : STATUS_TONE[text.status] === 'gold' ? 'gold' : STATUS_TONE[text.status] === 'accent' ? 'accent' : 'protein'] }]}>
            <AppText variant="caption" weight="extrabold" tone={STATUS_TONE[text.status]} testID={`health-${id}-status`}>
              {copy.health.status[text.status]}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="title" weight="extrabold" testID={`health-${id}-value`}>
        {text.value}
      </AppText>
      {text.progress !== null ? (
        <View style={styles.track}>
          <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(4, Math.round(text.progress * 100))}%` }]} />
        </View>
      ) : null}
      <AppText tone="muted" testID={`health-${id}-line`}>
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
          <AppText variant="small" weight="extrabold" tone="accent">
            {copy.health.how}
          </AppText>
          <AppText variant="small">{text.how}</AppText>
        </View>
      ) : (
        <AppText variant="caption" weight="semibold" tone="accent">
          {copy.health.how} ›
        </AppText>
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
  return (
    <Pressable
      testID="health-lab"
      accessibilityRole="button"
      accessibilityHint={copy.feel.openLab}
      onPress={() => {
        playHaptic('select');
        router.push('/lab');
      }}
      style={({ pressed }) => [styles.card, styles.labEntry, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.lab} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="flask" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{copy.feel.title}</AppText>
        <AppText variant="small" tone={run && day > LAB_DAYS ? 'gold' : 'muted'} testID="health-lab-line">
          {line}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

/** Stage 46: the way into the GLP-1 companion, with today's shield once it's on. */
function Glp1Entry({ done, full }: { done: number | null; full: boolean }) {
  const glp1 = useGlp1();
  const on = glp1.on && glp1.form !== null && done !== null;
  return (
    <Pressable
      testID="health-glp1"
      accessibilityRole="button"
      accessibilityHint={copy.glp1.open}
      onPress={() => {
        playHaptic('select');
        router.push('/glp1');
      }}
      style={({ pressed }) => [styles.card, styles.labEntry, { borderColor: full && on ? color.shieldUp : color.shieldWater, opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={on && full ? gradient.shieldUp : gradient.glp1} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="shield-checkmark" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{copy.glp1.title}</AppText>
        <AppText variant="small" tone={on && full ? 'gold' : 'muted'} testID="health-glp1-line">
          {!on ? copy.glp1.entryOff : full ? copy.glp1.entryFull : copy.glp1.entryOn(done ?? 0)}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

/** Stage 47: the way into cycle-aware mode, with today's day and phase once it's on. */
function CycleEntry({ today }: { today: LocalDate }) {
  const cycle = useCycle();
  const now = cycle.on ? cycleNow({ starts: cycle.starts, cycleDays: cycle.cycleDays, periodDays: cycle.periodDays, today }) : null;
  const t = copy.cycle;
  return (
    <Pressable
      testID="health-cycle"
      accessibilityRole="button"
      accessibilityHint={t.open}
      onPress={() => {
        playHaptic('select');
        router.push('/cycle');
      }}
      style={({ pressed }) => [styles.card, styles.labEntry, { borderColor: now ? PHASE_COLOR[now.phase] : color.cyclePeriod, opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.cycle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="sync" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{t.title}</AppText>
        <AppText variant="small" tone="muted" style={now ? { color: PHASE_COLOR[now.phase] } : undefined} testID="health-cycle-line">
          {now ? t.entryOn(now.day, t.phases[now.phase]) : cycle.on ? t.entrySetUp : t.entryOff}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

/** Stage 51: the way into the report for a dietitian, doctor or trainer, with the next visit once there is one. */
function ReportEntry({ today, timeZone }: { today: LocalDate; timeZone: string }) {
  const prefs = useReportPrefs();
  const t = copy.report;
  const visit = prefs.visit !== null && prefs.visit >= today ? prefs.visit : null;
  const line = visit === today ? t.entryVisitToday : visit ? t.entryVisit(weekdayDay(visit)) : prefs.lastMadeAt ? t.lastMade(shortDay(toAppDay(prefs.lastMadeAt, timeZone).date)) : t.entryLine;
  return (
    <Pressable
      testID="health-report"
      accessibilityRole="button"
      accessibilityHint={t.open}
      onPress={() => {
        playHaptic('select');
        router.push({ pathname: '/report', params: { from: 'health' } });
      }}
      style={({ pressed }) => [styles.card, styles.labEntry, { borderColor: visit ? color.gold : color.printAccent, opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <LinearGradient colors={gradient.printBand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
        <Icon name="document-text" tint={color.onPrimary} />
      </LinearGradient>
      <View style={styles.flex}>
        <AppText weight="extrabold">{t.entryTitle}</AppText>
        <AppText variant="small" tone={visit ? 'gold' : 'muted'} testID="health-report-line">
          {line}
        </AppText>
      </View>
      <Icon name="chevron-forward" tint={color.textMuted} small />
    </Pressable>
  );
}

export function HealthScreen({ inTab = false }: { inTab?: boolean }) {
  const profile = useProfile();
  const data = useHomeData();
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
    meals: home ? home.merged.meals.values() : [],
    workouts: home ? home.merged.workouts.values() : [],
    timeZone,
    today: day,
    proteinTargetG: home?.state.targets.proteinG ?? 0,
    maintainCalories: home?.state.targets.maintainCalories ?? 0,
  });

  if (!profile || !home) return <Redirect href="/" />;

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
    <Screen glow="energy" tab={inTab}>
      <View style={styles.header}>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header" testID="health-title">
          {copy.health.title(profile.displayName)}
        </AppText>
        <AppText tone="muted">{copy.health.subtitle}</AppText>
        {profile.pregnantOrBreastfeeding ? (
          <AppText variant="small" weight="semibold" tone="accent" testID="health-pregnant">
            {copy.health.pregnantNote}
          </AppText>
        ) : null}
      </View>
      <ScoreCard score={score} />
      <LabEntry today={today} />
      <Glp1Entry done={glp1.glp1.on ? glp1.now.shield.done.length : null} full={glp1.now.shield.full} />
      {profile.pregnantOrBreastfeeding ? null : <CycleEntry today={today} />}
      <ReportEntry today={today} timeZone={timeZone} />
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
  header: { gap: spacing.sm },
  flex: { flex: 1 },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: size.borderWidth,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  status: { borderRadius: radius.pill, borderWidth: size.borderWidth, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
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
  labEntry: { flexDirection: 'row', alignItems: 'center', borderColor: color.feelMood },
});
