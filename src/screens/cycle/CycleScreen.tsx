// Stage 47: cycle-aware mode. An orange-to-gold hero; today's big phase ring
// with what the phase is like, what to eat and how to move; a six-week calendar
// to tap the days a period started; the cycle and period lengths (the cycle one
// learned from the dates once there are two); the next two weeks of phases;
// dishes for this phase, cooked along in Chef mode; how they feel today, with a
// food tip and the pattern over time; and the last periods. Estimates from
// dates, never a diagnosis, and none of it leaves the phone. Paused while
// pregnant or breastfeeding.

import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  clampPeriodDays,
  CYCLE_DAYS,
  CYCLE_PHASES,
  cycleHistory,
  cycleNow,
  PERIOD_DAYS,
  phaseDishes,
  phasesAhead,
  symptomPattern,
} from '@core/cycle.ts';
import { addDays, isoWeekday, toAppDay, weekStart } from '@core/days.ts';
import { slotName } from '@core/mealSlots.ts';
import type { Recipe } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PHASE_COLOR, PHASE_SOFT, PhaseRing } from '@/components/PhaseRing.tsx';
import { Screen } from '@/components/Screen.tsx';
import { SectionLabel } from '@/components/SectionLabel.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { copy } from '@/copy/en-US.ts';
import { addStart, removeStart, setCycle, useCycle } from '@/cycle/cycle.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useProfile } from '@/profile/profile.ts';
import { color, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { FocusChips, nextLine, StartButton, SymptomCheck } from './CycleParts.tsx';

const MINUTE_MS = 60_000;
const CALENDAR_WEEKS_BACK = 4;
const CALENDAR_DAYS = 42;
const t = copy.cycle;

const letter = (weekday: number) => copy.weekdays[weekday - 1].slice(0, 1);

function dateText(date: LocalDate): string {
  const [, m, d] = date.split('-').map(Number);
  return copy.time.shortDate(m, d);
}

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function cook(recipe: Recipe) {
  playHaptic('stepDone');
  cookRecipe(recipe);
}

function Stepper({
  testID,
  title,
  value,
  min,
  max,
  onChange,
}: {
  testID: string;
  title: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  function step(by: number) {
    const next = Math.min(Math.max(value + by, min), max);
    if (next === value) return;
    playHaptic('select');
    onChange(next);
  }
  return (
    <View style={styles.stepper}>
      <AppText variant="small" weight="extrabold" style={styles.flex}>
        {title}
      </AppText>
      <Pressable
        testID={`${testID}-fewer`}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${t.fewer}`}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        onPress={() => step(-1)}
        style={({ pressed }) => [styles.stepButton, { opacity: value <= min ? opacity.soft : pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="remove" tint={color.text} small />
      </Pressable>
      <AppText weight="extrabold" align="center" style={styles.stepValue} testID={`${testID}-value`}>
        {t.daysValue(value)}
      </AppText>
      <Pressable
        testID={`${testID}-more`}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${t.more}`}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        onPress={() => step(1)}
        style={({ pressed }) => [styles.stepButton, { opacity: value >= max ? opacity.soft : pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="add" tint={color.text} small />
      </Pressable>
    </View>
  );
}

export function CycleScreen() {
  const profile = useProfile();
  const cycle = useCycle();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const learning = useTaste();
  const [turnedOn, setTurnedOn] = useState(false);
  const [saved, setSaved] = useState(false);
  const [calendarNote, setCalendarNote] = useState<string | null>(null);

  if (!profile) return <Redirect href="/" />;

  const appDay = toAppDay(nowMs, timeZone);
  const today = appDay.date;
  const paused = profile.pregnantOrBreastfeeding;
  const now = cycleNow({ starts: cycle.starts, cycleDays: cycle.cycleDays, periodDays: cycle.periodDays, today });
  const live = cycle.on && now !== null;
  const log = cycle.symptoms.find((s) => s.date === today) ?? null;
  const pattern = symptomPattern(cycle.symptoms, cycle.starts, cycle.cycleDays, cycle.periodDays);
  const ahead = live ? phasesAhead(now, today) : [];
  const history = cycleHistory(cycle.starts);
  const startedToday = now?.lastStart === today;
  const dishes = live
    ? phaseDishes(now.phase, slotName(appDay.minutes), {
        diet: profile.diet,
        avoid: profile.avoid,
        focus: profile.focus,
        practices: profile.practices,
        kitchens: profile.kitchens,
        likes: learning.on ? learning.taste.proteins.map((p) => p.key) : [],
      })
    : [];

  // The calendar: four weeks back, this week and next, Monday first.
  const first = addDays(weekStart(today), -CALENDAR_WEEKS_BACK * 7);
  const days = Array.from({ length: CALENDAR_DAYS }, (_, i) => addDays(first, i));
  const periodLength = now?.periodDays ?? clampPeriodDays(cycle.periodDays);
  const starts = new Set(cycle.starts);
  const periodDays = new Set(cycle.starts.flatMap((s) => Array.from({ length: periodLength }, (_, i) => addDays(s, i)).filter((d) => d <= today)));
  const likelyDays = new Set(now && !now.late ? Array.from({ length: periodLength }, (_, i) => addDays(now.nextStart, i)).filter((d) => d > today) : []);

  function noteOn() {
    if (!cycle.on) {
      playSound('open');
      setTurnedOn(true);
    }
  }

  function tapDay(date: LocalDate) {
    if (date > today) return;
    if (starts.has(date)) {
      playHaptic('select');
      void removeStart(date);
      setCalendarNote(t.calendarRemoved(dateText(date)));
      return;
    }
    playHaptic('milestone');
    playSound('quest');
    noteOn();
    void addStart(date);
    setCalendarNote(t.calendarSaved(dateText(date)));
  }

  function turnOn() {
    playHaptic('select');
    noteOn();
    void setCycle({ on: true });
  }

  function turnOff() {
    playHaptic('select');
    void setCycle({ on: false });
    back();
  }

  return (
    <Screen glow="energy" footer={<TextLink testID="cycle-back" label={t.back} onPress={back} />}>
      <LinearGradient colors={gradient.cycle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <AppText variant="caption" weight="extrabold" tone="onPrimary">
              {t.kicker.toUpperCase()}
            </AppText>
            <AppText variant="headline" weight="extrabold" tone="onPrimary" accessibilityRole="header" testID="cycle-title">
              {t.heroTitle}
            </AppText>
          </View>
          <View style={styles.heroBadge}>
            <Icon name="sync" tint={color.cyclePeriod} big />
          </View>
        </View>
        <AppText tone="onPrimary">{t.heroBody}</AppText>
      </LinearGradient>

      {paused ? (
        <Card testID="cycle-paused">
          <View style={styles.row}>
            <Icon name="heart" tint={color.cyclePeriod} />
            <AppText weight="semibold" style={styles.flex}>
              {t.paused}
            </AppText>
          </View>
        </Card>
      ) : (
        <>
          {turnedOn && cycle.on ? (
            <FadeIn>
              <AppText weight="extrabold" tone="accent" align="center" testID="cycle-turned-on">
                {t.turnedOn}
              </AppText>
            </FadeIn>
          ) : null}

          {live ? (
            <Card testID="cycle-today" accent={PHASE_COLOR[now.phase]}>
              <View style={styles.ringWrap}>
                <PhaseRing
                  big
                  spans={now.spans}
                  length={now.length}
                  day={now.day}
                  phase={now.phase}
                  testID="cycle-big-ring"
                  accessibilityLabel={t.ringLabel(now.day, t.phaseWords[now.phase])}
                >
                  <AppText variant="caption" weight="extrabold" tone="muted">
                    {t.dayLabel(now.day).toUpperCase()}
                  </AppText>
                  <AppText variant="headline" weight="extrabold" style={{ color: PHASE_COLOR[now.phase] }} testID="cycle-big-phase">
                    {t.phases[now.phase]}
                  </AppText>
                </PhaseRing>
              </View>
              <AppText weight="extrabold" align="center" testID="cycle-big-next">
                {nextLine(now)}
              </AppText>
              {saved && startedToday ? (
                <FadeIn>
                  <AppText weight="extrabold" tone="protein" align="center" testID="cycle-big-saved">
                    {t.startedSaved}
                  </AppText>
                </FadeIn>
              ) : null}
              <AppText variant="small" testID="cycle-big-what">
                {t.phaseWhat[now.phase]}
              </AppText>
              <FocusChips phase={now.phase} />
              <View style={[styles.tile, { backgroundColor: PHASE_SOFT[now.phase] }]} testID="cycle-food">
                <View style={styles.row}>
                  <Icon name="nutrition" tint={PHASE_COLOR[now.phase]} small />
                  <AppText variant="small" weight="extrabold">
                    {t.foodTitle}
                  </AppText>
                </View>
                <AppText variant="small">{t.phaseFood[now.phase]}</AppText>
              </View>
              <View style={[styles.tile, { backgroundColor: PHASE_SOFT[now.phase] }]} testID="cycle-move">
                <View style={styles.row}>
                  <Icon name="barbell" tint={PHASE_COLOR[now.phase]} small />
                  <AppText variant="small" weight="extrabold">
                    {t.moveTitle}
                  </AppText>
                </View>
                <AppText variant="small">{t.phaseMove[now.phase]}</AppText>
              </View>
              {now.veryLate ? (
                <AppText variant="small" tone="muted" testID="cycle-big-late">
                  {t.late}
                </AppText>
              ) : null}
              {!startedToday && (now.phase !== 'period' || now.late) ? <StartButton today={today} onSaved={() => setSaved(true)} /> : null}
            </Card>
          ) : now && !cycle.on ? (
            <Card testID="cycle-off">
              <AppText weight="semibold">{t.settingBody}</AppText>
              <PrimaryButton testID="cycle-turn-on" label={t.turnOn} onPress={turnOn} />
            </Card>
          ) : (
            <Card testID="cycle-set-up" accent={color.cyclePeriod}>
              <AppText variant="bodyLarge" weight="extrabold">
                {t.setUpTitle}
              </AppText>
              <AppText variant="small" tone="muted">
                {t.setUpBody}
              </AppText>
              <StartButton
                today={today}
                onSaved={() => {
                  noteOn();
                  setSaved(true);
                }}
              />
            </Card>
          )}

          <SectionLabel>{t.calendarTitle}</SectionLabel>
          <Card testID="cycle-calendar">
            <AppText variant="small" tone="muted">
              {t.calendarHint}
            </AppText>
            <View style={styles.calRow}>
              {days.slice(0, 7).map((d) => (
                <AppText key={d} variant="caption" weight="extrabold" tone="muted" align="center" style={styles.calHead}>
                  {letter(isoWeekday(d))}
                </AppText>
              ))}
            </View>
            {Array.from({ length: CALENDAR_DAYS / 7 }, (_, w) => (
              <View key={w} style={styles.calRow}>
                {days.slice(w * 7, w * 7 + 7).map((d) => {
                  const start = starts.has(d);
                  const inPeriod = periodDays.has(d);
                  const likely = likelyDays.has(d);
                  const future = d > today;
                  const dayOfMonth = Number(d.slice(8, 10));
                  return (
                    <Pressable
                      key={d}
                      testID={`cycle-cal-${d}`}
                      accessibilityRole="button"
                      accessibilityLabel={t.calendarDay(dateText(d), start)}
                      accessibilityState={{ selected: start, disabled: future }}
                      disabled={future}
                      onPress={() => tapDay(d)}
                      style={({ pressed }) => [
                        styles.calDay,
                        inPeriod ? styles.calPeriod : null,
                        start ? styles.calStart : null,
                        likely ? styles.calLikely : null,
                        d === today ? styles.calToday : null,
                        { opacity: future && !likely ? opacity.soft : pressed ? opacity.pressed : opacity.full },
                      ]}
                    >
                      <AppText variant="caption" weight={start || d === today ? 'extrabold' : 'semibold'} tone={start ? 'onPrimary' : 'default'}>
                        {dayOfMonth === 1 ? copy.months[Number(d.slice(5, 7)) - 1] : dayOfMonth}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ))}
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.calStart]} />
                <AppText variant="caption" tone="muted">
                  {t.legendStart}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.calPeriod]} />
                <AppText variant="caption" tone="muted">
                  {t.legendPeriod}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.calLikely]} />
                <AppText variant="caption" tone="muted">
                  {t.legendNext}
                </AppText>
              </View>
            </View>
            {calendarNote ? (
              <FadeIn key={calendarNote}>
                <AppText variant="small" weight="extrabold" tone="accent" testID="cycle-cal-note">
                  {calendarNote}
                </AppText>
              </FadeIn>
            ) : null}
          </Card>

          <Card testID="cycle-lengths">
            {now?.learned ? (
              <View style={styles.gap}>
                <AppText variant="small" weight="extrabold">
                  {t.lengthTitle}
                </AppText>
                <AppText variant="small" weight="semibold" tone="accent" testID="cycle-learned">
                  {t.learned(now.length)}
                </AppText>
              </View>
            ) : (
              <View style={styles.gap}>
                <Stepper
                  testID="cycle-length"
                  title={t.lengthTitle}
                  value={cycle.cycleDays}
                  min={CYCLE_DAYS.min}
                  max={CYCLE_DAYS.max}
                  onChange={(n) => void setCycle({ cycleDays: n })}
                />
                <AppText variant="small" tone="muted">
                  {t.lengthHint}
                </AppText>
              </View>
            )}
            <Stepper
              testID="cycle-period"
              title={t.periodLengthTitle}
              value={cycle.periodDays}
              min={PERIOD_DAYS.min}
              max={PERIOD_DAYS.max}
              onChange={(n) => void setCycle({ periodDays: n })}
            />
          </Card>

          {live ? (
            <>
              <SectionLabel>{t.aheadTitle}</SectionLabel>
              <Card testID="cycle-ahead">
                {ahead.length > 0 ? (
                  <>
                    {[0, 1].map((w) => (
                      <View key={w} style={styles.aheadRow}>
                        {ahead.slice(w * 7, w * 7 + 7).map((a) => {
                          const weekday = isoWeekday(a.date);
                          return (
                            <View
                              key={a.date}
                              style={styles.aheadCell}
                              accessible
                              accessibilityLabel={t.aheadDay(copy.weekdays[weekday - 1], t.phaseWords[a.phase])}
                              testID={`cycle-ahead-${a.date}`}
                            >
                              <View style={[styles.aheadDot, { backgroundColor: PHASE_COLOR[a.phase] }, a.date === today ? styles.aheadToday : null]} />
                              <AppText variant="caption" weight={a.date === today ? 'extrabold' : 'semibold'} tone={a.date === today ? 'default' : 'muted'}>
                                {letter(weekday)}
                              </AppText>
                            </View>
                          );
                        })}
                      </View>
                    ))}
                    <View style={styles.legend}>
                      {CYCLE_PHASES.map((p) => (
                        <View key={p} style={styles.legendItem}>
                          <View style={[styles.legendDot, { backgroundColor: PHASE_COLOR[p] }]} />
                          <AppText variant="caption" tone="muted">
                            {t.phases[p]}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </>
                ) : (
                  <AppText variant="small" tone="muted" testID="cycle-ahead-late">
                    {t.aheadLate}
                  </AppText>
                )}
              </Card>

              {dishes.length > 0 ? (
                <>
                  <SectionLabel>{t.dishesTitle}</SectionLabel>
                  {dishes.map((r) => (
                    <Card key={r.key} testID={`cycle-dish-${r.key}`} accent={PHASE_COLOR[now.phase]}>
                      <View style={styles.row}>
                        <LinearGradient colors={gradient.cycle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dishIcon}>
                          <Icon name="restaurant" tint={color.onPrimary} />
                        </LinearGradient>
                        <View style={styles.flex}>
                          <AppText weight="extrabold">{r.name}</AppText>
                          <AppText variant="small" tone="muted">
                            {r.hook}
                          </AppText>
                        </View>
                      </View>
                      <AppText variant="small" weight="extrabold" tone="protein">
                        {t.dishLine(r.proteinG, r.minutes)}
                      </AppText>
                      <TextLink inline testID={`cycle-cook-${r.key}`} label={t.dishCook(r.name)} onPress={() => cook(r)} />
                    </Card>
                  ))}
                </>
              ) : null}

              <SectionLabel>{t.symptomsTitle}</SectionLabel>
              <Card testID="cycle-symptom-card">
                <SymptomCheck today={today} log={log} compact={false} />
                {pattern ? (
                  <View style={styles.row} testID="cycle-pattern">
                    <Icon name="analytics" tint={PHASE_COLOR[pattern.phase]} small />
                    <AppText variant="small" weight="semibold" style={styles.flex}>
                      {t.pattern(t.symptomNouns[pattern.kind], t.phaseWords[pattern.phase], pattern.days)}
                    </AppText>
                  </View>
                ) : null}
              </Card>
            </>
          ) : null}

          {history.length > 0 ? (
            <>
              <SectionLabel>{t.historyTitle}</SectionLabel>
              <Card testID="cycle-history">
                {history.map((h, i) => (
                  <View key={h.start} style={styles.historyRow} testID={`cycle-history-${h.start}`}>
                    <View style={[styles.historyDot, i === 0 ? styles.calStart : styles.calPeriod]} />
                    <View style={styles.flex}>
                      <AppText variant="small" weight={i === 0 ? 'extrabold' : 'semibold'}>
                        {h.days === null ? t.historyNow(dateText(h.start)) : t.historyRow(dateText(h.start), h.days)}
                      </AppText>
                      {h.days !== null ? (
                        <View style={styles.historyTrack}>
                          <LinearGradient
                            colors={gradient.cycle}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[styles.historyBar, { width: `${Math.min(h.days / CYCLE_DAYS.max, 1) * 100}%` }]}
                          />
                        </View>
                      ) : null}
                    </View>
                    <Pressable
                      testID={`cycle-remove-${h.start}`}
                      accessibilityRole="button"
                      accessibilityLabel={t.remove(dateText(h.start))}
                      onPress={() => {
                        playHaptic('select');
                        void removeStart(h.start);
                      }}
                      style={({ pressed }) => [styles.remove, { opacity: pressed ? opacity.pressed : opacity.full }]}
                    >
                      <Icon name="close-circle-outline" tint={color.textMuted} small />
                    </Pressable>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}

      <View style={styles.note}>
        <Icon name="information-circle" tint={color.cyclePeriod} small />
        <AppText variant="small" tone="muted" style={styles.flex} testID="cycle-note">
          {t.note}
        </AppText>
      </View>
      {cycle.on ? <TextLink tone="muted" testID="cycle-turn-off" label={t.turnOff} onPress={turnOff} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hero: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroBadge: {
    width: size.labBeaker,
    height: size.labBeaker,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.onPrimary,
  },
  ringWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  tile: { gap: spacing.xxs, padding: spacing.md, borderRadius: radius.lg },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepButton: {
    width: size.touchMin,
    height: size.touchMin,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
  },
  stepValue: { minWidth: size.touchMin * 1.5 },
  calRow: { flexDirection: 'row', justifyContent: 'space-between' },
  calHead: { width: size.cycleCalDay },
  calDay: {
    width: size.cycleCalDay,
    height: size.cycleCalDay,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calPeriod: { backgroundColor: color.cyclePeriodSoft },
  calStart: { backgroundColor: color.cyclePeriod },
  calLikely: { borderWidth: size.borderWidth, borderColor: color.cyclePeriod, borderStyle: 'dashed' },
  calToday: { borderWidth: size.borderWidth, borderColor: color.accent },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  legendDot: { width: size.cycleDot, height: size.cycleDot, borderRadius: radius.pill },
  aheadRow: { flexDirection: 'row', justifyContent: 'space-between' },
  aheadCell: { width: size.cycleCalDay, alignItems: 'center', gap: spacing.xxs },
  aheadDot: { width: size.cycleAheadDot, height: size.cycleAheadDot, borderRadius: radius.pill },
  aheadToday: { borderWidth: size.borderWidth, borderColor: color.text, transform: [{ scale: 1.3 }] },
  dishIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyDot: { width: size.cycleDot, height: size.cycleDot, borderRadius: radius.pill },
  historyTrack: { height: spacing.xs, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden', marginTop: spacing.xxs },
  historyBar: { height: '100%', borderRadius: radius.pill },
  remove: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surface },
});
