// Stage 47: cycle-aware mode. A gold-to-champagne hero; today's big phase ring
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
import { Platform, Pressable, View } from 'react-native';

import {
  clampPeriodDays,
  CYCLE_DAYS,
  CYCLE_PHASES,
  cycleHistory,
  cycleNow,
  PERIOD_DAYS,
  periodSoon,
  phaseDishes,
  phasesAhead,
  symptomPattern,
  withFelt,
} from '@core/cycle.ts';
import { addDays, isoWeekday, toAppDay, weekStart } from '@core/days.ts';
import { slotName } from '@core/mealSlots.ts';
import type { Recipe } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { memoryPicks, useCoachMemory } from '@/coach/coachMemory.ts';
import { coachPrefs } from '@/coach/nextStop.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import { PHASE_COLOR, PHASE_SOFT, PhaseRing } from '@/components/PhaseRing.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Section } from '@/components/SectionLabel.tsx';
import { Toggle } from '@/components/Toggle.tsx';
import { DishRow } from '@/components/DishRow.tsx';
import { cookRecipe } from '@/cook/cookRecipe.ts';
import { copy } from '@/copy/en-US.ts';
import { addStart, removeStart, setCycle, useCycle } from '@/cycle/cycle.ts';
import { useFeelGood } from '@/feelGood/feelGood.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { useTaste } from '@/learn/taste.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useProfile } from '@/profile/profile.ts';
import { openPhoneSettings, setMonthNote } from '@/reminders/index.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, gradient, opacity, radius, readable, size, spacing } from '@/theme/tokens.ts';

import { FocusChips, nextLine, PHASE_ICON, ReadyList, StartButton, SymptomCheck } from './CycleParts.tsx';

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
      <AppText variant="small" weight="semibold" style={styles.flex}>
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
      <AppText weight="semibold" align="center" style={styles.stepValue} testID={`${testID}-value`}>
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
  const memory = useCoachMemory();
  const { topics, days: felt } = useFeelGood();
  const [noteBlocked, setNoteBlocked] = useState(false);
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
  const pattern = symptomPattern(withFelt(cycle.symptoms, felt), cycle.starts, cycle.cycleDays, cycle.periodDays);
  const ahead = live ? phasesAhead(now, today) : [];
  const history = cycleHistory(cycle.starts);
  const startedToday = now?.lastStart === today;
  // How they eat, with what they told the coach to leave out.
  const prefs = coachPrefs(profile, learning.on ? learning.taste.proteins.map((p) => p.key) : [], memoryPicks(memory), topics);
  const dishes = live ? phaseDishes(now.phase, slotName(appDay.minutes), prefs) : [];
  const lowDay = withFelt([], felt.filter((d) => d.date === today)).some((l) => l.kinds.length > 0);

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

  async function setNote(on: boolean) {
    playHaptic('select');
    setNoteBlocked(false);
    setNoteBlocked((await setMonthNote(on)) === 'blocked');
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
    <Screen back={back} leaveID="cycle-back" pageName={t.heroTitle}>
      <PlateView colors={gradient.cycle} style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {t.kicker}
            </AppText>
            <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header" testID="cycle-title">
              {t.heroTitle}
            </AppText>
          </View>
          <View style={styles.heroBadge}>
            <Icon name="sync" tint={color.accent} big />
          </View>
        </View>
        <AppText tone="onPrimary">{t.heroBody}</AppText>
      </PlateView>

      {paused ? (
        <Card testID="cycle-paused">
          <View style={styles.row}>
            <Icon name="heart" tint={color.accent} />
            <AppText weight="semibold" style={styles.flex}>
              {t.paused}
            </AppText>
          </View>
        </Card>
      ) : (
        <>
          {turnedOn && cycle.on ? (
            <FadeIn>
              <AppText weight="semibold" tone="accent" align="center" testID="cycle-turned-on">
                {t.turnedOn}
              </AppText>
            </FadeIn>
          ) : null}

          {live ? (
            <Card testID="cycle-today">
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
                  <AppText variant="small" weight="semibold" tone="secondary">
                    {t.dayLabel(now.day)}
                  </AppText>
                  <AppText variant="headline" weight="bold" style={{ color: readable(PHASE_COLOR[now.phase]) }} testID="cycle-big-phase">
                    {t.phases[now.phase]}
                  </AppText>
                </PhaseRing>
              </View>
              <AppText weight="semibold" align="center" testID="cycle-big-next">
                {nextLine(now)}
              </AppText>
              {saved && startedToday ? (
                <FadeIn>
                  <AppText weight="semibold" tone="protein" align="center" testID="cycle-big-saved">
                    {t.startedSaved}
                  </AppText>
                </FadeIn>
              ) : null}
              <AppText variant="small" testID="cycle-big-what">
                {t.phaseWhat[now.phase]}
              </AppText>
              <FocusChips phase={now.phase} />
              {periodSoon(now) ? <ReadyList now={now} prefs={prefs} /> : null}
              <View style={[styles.tile, { backgroundColor: PHASE_SOFT[now.phase] }]} testID="cycle-food">
                <View style={styles.row}>
                  <Icon name="nutrition" tint={PHASE_COLOR[now.phase]} small />
                  <AppText variant="small" weight="semibold">
                    {t.foodTitle}
                  </AppText>
                </View>
                <AppText variant="small">{t.phaseFood[now.phase]}</AppText>
              </View>
              <View style={[styles.tile, { backgroundColor: PHASE_SOFT[now.phase] }]} testID="cycle-move">
                <View style={styles.row}>
                  <Icon name="barbell" tint={PHASE_COLOR[now.phase]} small />
                  <AppText variant="small" weight="semibold">
                    {t.moveTitle}
                  </AppText>
                </View>
                <AppText variant="small">{t.phaseMove[now.phase]}</AppText>
              </View>
              {now.veryLate ? (
                <AppText variant="small" tone="secondary" testID="cycle-big-late">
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
            <Card testID="cycle-set-up">
              <AppText variant="bodyLarge" weight="semibold">
                {t.setUpTitle}
              </AppText>
              <AppText variant="small" tone="secondary">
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

          <Section title={t.calendarTitle}>
          <Card testID="cycle-calendar">
            <AppText variant="small" tone="secondary">
              {t.calendarHint}
            </AppText>
            <View style={styles.calRow}>
              {days.slice(0, 7).map((d) => (
                <AppText key={d} variant="caption" weight="semibold" tone="secondary" align="center" style={styles.calHead}>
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
                      <AppText variant="caption" weight={start || d === today ? 'bold' : 'semibold'} tone={start ? 'onPrimary' : 'default'}>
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
                <AppText variant="caption" tone="secondary">
                  {t.legendStart}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.calPeriod]} />
                <AppText variant="caption" tone="secondary">
                  {t.legendPeriod}
                </AppText>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.calLikely]} />
                <AppText variant="caption" tone="secondary">
                  {t.legendNext}
                </AppText>
              </View>
            </View>
            {calendarNote ? (
              <FadeIn key={calendarNote}>
                <AppText variant="small" weight="semibold" tone="accent" testID="cycle-cal-note">
                  {calendarNote}
                </AppText>
              </FadeIn>
            ) : null}
          </Card>
          </Section>

          <Card testID="cycle-lengths">
            {now?.learned ? (
              <View style={styles.gap}>
                <AppText variant="small" weight="semibold">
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
                <AppText variant="small" tone="secondary">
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
              <Section title={t.aheadTitle}>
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
                              <View style={[styles.aheadDot, { backgroundColor: PHASE_SOFT[a.phase], borderColor: PHASE_COLOR[a.phase] }, a.date === today ? styles.aheadToday : null]}>
                                <Icon name={PHASE_ICON[a.phase]} tint={PHASE_COLOR[a.phase]} small />
                              </View>
                              <AppText variant="caption" weight={a.date === today ? 'bold' : 'semibold'} tone={a.date === today ? 'default' : 'muted'}>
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
                          <Icon name={PHASE_ICON[p]} tint={PHASE_COLOR[p]} small />
                          <AppText variant="caption" tone="secondary">
                            {t.phases[p]}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  </>
                ) : (
                  <AppText variant="small" tone="secondary" testID="cycle-ahead-late">
                    {t.aheadLate}
                  </AppText>
                )}
              </Card>
              </Section>

              {dishes.length > 0 ? (
                <Section title={t.dishesTitle}>
                  {dishes.map((r) => (
                    <DishRow
                      key={r.key}
                      testID={`cycle-dish-${r.key}`}
                      pressTestID={`cycle-cook-${r.key}`}
                      name={r.name}
                      hook={r.hook}
                      detail={t.dishLine(r.proteinG, r.minutes)}
                      accessibilityLabel={t.dishCook(r.name)}
                      onPress={() => cook(r)}
                    />
                  ))}
                </Section>
              ) : null}

              {/* There are no phone notes on the web link. */}
              {Platform.OS === 'web' ? null : (
                <Card testID="cycle-note-card">
                  <Toggle testID="cycle-note-toggle" label={t.noteLabel} detail={t.noteDetail} value={cycle.note} onChange={(on) => void setNote(on)} />
                  {cycle.note && noteBlocked ? (
                    <View style={styles.blocked}>
                      <AppText variant="small" tone="secondary" testID="cycle-note-blocked">
                        {copy.settings.remindersBlocked}
                      </AppText>
                      <TextLink inline testID="cycle-note-settings" label={copy.settings.openPhoneSettings} onPress={openPhoneSettings} />
                    </View>
                  ) : null}
                </Card>
              )}

              <Section title={t.symptomsTitle}>
              <Card testID="cycle-symptom-card">
                <SymptomCheck today={today} log={log} compact={false} bleeding={now.phase === 'period' && !now.late} lowDay={lowDay} />
                {pattern ? (
                  <View style={styles.row} testID="cycle-pattern">
                    <Icon name="analytics" tint={PHASE_COLOR[pattern.phase]} small />
                    <AppText variant="small" weight="semibold" style={styles.flex}>
                      {t.pattern(t.symptomNouns[pattern.kind], t.phaseWords[pattern.phase], pattern.days)}
                    </AppText>
                  </View>
                ) : null}
              </Card>
              </Section>
            </>
          ) : null}

          {history.length > 0 ? (
            <Section title={t.historyTitle}>
              <Card testID="cycle-history">
                {history.map((h, i) => (
                  <View key={h.start} style={styles.historyRow} testID={`cycle-history-${h.start}`}>
                    <View style={[styles.historyDot, i === 0 ? styles.calStart : styles.calPeriod]} />
                    <View style={styles.flex}>
                      <AppText variant="small" weight={i === 0 ? 'bold' : 'semibold'}>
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
            </Section>
          ) : null}
        </>
      )}

      {/* Women part 6: like every page of help, it always says when a doctor is the right person to ask. */}
      <Section title={copy.feelGood.doctorTitle}>
        <Card testID="cycle-care">
          <View style={styles.point}>
            <Icon name="medkit-outline" tint={color.accent} small />
            <AppText style={styles.flex}>{t.care}</AppText>
          </View>
        </Card>
      </Section>

      <View style={styles.note}>
        <Icon name="information-circle" tint={color.accent} small />
        <AppText variant="small" tone="secondary" style={styles.flex} testID="cycle-note">
          {t.note}
        </AppText>
      </View>
      {cycle.on ? <TextLink tone="muted" testID="cycle-turn-off" label={t.turnOff} onPress={turnOff} /> : null}
    </Screen>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  gap: { gap: spacing.sm },
  blocked: { gap: spacing.sm, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm },
  hero: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroBadge: {
    width: size.labBeaker,
    height: size.labBeaker,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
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
  aheadDot: { width: size.cycleAheadDot, height: size.cycleAheadDot, borderRadius: radius.pill, borderWidth: size.borderWidth, alignItems: 'center', justifyContent: 'center' },
  aheadToday: { borderColor: color.text },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  historyDot: { width: size.cycleDot, height: size.cycleDot, borderRadius: radius.pill },
  historyTrack: { height: spacing.xs, borderRadius: radius.pill, backgroundColor: color.surfaceRaised, overflow: 'hidden', marginTop: spacing.xxs },
  historyBar: { height: '100%', borderRadius: radius.pill },
  remove: { width: size.touchMin, height: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surface },
}));
