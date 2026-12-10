// Stage 51: your report for a dietitian, doctor or trainer. Up top, the report
// itself as a floating sheet of paper that changes as you choose. Below: who
// it's for (it sets the title and what leads), 2 or 4 weeks, the parts as chips
// to tap in and out, your name and questions for the visit (with ones to tap
// in), and the visit's day for a reminder the evening before. "Make my report"
// prints the sheet out of a glowing slot, stamps it Ready with confetti, then
// opens the share sheet with the PDF. On the web the browser's print window
// opens instead. Everything is made on the phone; nothing is uploaded.

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  availableParts,
  buildCareReport,
  type CareReport,
  defaultParts,
  isReportAudience,
  NAME_MAX_CHARS,
  NOTE_MAX_CHARS,
  orderedParts,
  partHasData,
  REPORT_AUDIENCES,
  REPORT_FEW_DAYS,
  REPORT_RANGES,
  type ReportAudience,
  type ReportPart,
  type ReportPrefs,
  type ReportRange,
  reportSpan,
  VISIT_DAYS_AHEAD,
} from '@core/careReport.ts';
import { addDays, daysBetween, isoWeekday, toAppDay } from '@core/days.ts';
import { feelPatterns } from '@core/feel.ts';
import { fiberTargetG } from '@core/plants.ts';
import type { LocalDate } from '@core/types.ts';

import { track } from '@/analytics/index.ts';
import { useCalm } from '@/calm/calm.ts';
import { useCheckins } from '@/checkin/dayCheckin.ts';
import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton, SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { Screen } from '@/components/Screen.tsx';
import { Segmented } from '@/components/Segmented.tsx';
import { copy } from '@/copy/en-US.ts';
import { feelDays, useFeel } from '@/feel/feel.ts';
import { useGlp1 } from '@/glp1/glp1.ts';
import { homeDataStore, loadCachedHome, refreshHome, useHomeData } from '@/home/homeData.ts';
import { homeNow } from '@/home/today.ts';
import { useNow } from '@/hooks/useNow.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { useTimeZone } from '@/hooks/useTimeZone.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useOutboxOps } from '@/offline/index.ts';
import { type Profile, useProfile } from '@/profile/profile.ts';
import { resyncReminders } from '@/reminders/index.ts';
import { reportMaker } from '@/report/makeReport';
import { pageSize } from '@/report/makeTypes.ts';
import { reportHtml } from '@/report/reportHtml.ts';
import { setReportPrefs, useReportPrefs } from '@/report/reportPrefs.ts';
import { addQuestion, glanceTiles, longDay, partLine, shortDay, suggestedQuestions } from '@/report/reportView.ts';
import { color, duration, fontFamily, fontSize, opacity, radius, size, spacing } from '@/theme/tokens.ts';

import { PART_ICON, PART_TONE, ReportPaper } from './ReportPaper.tsx';

const MINUTE_MS = 60_000;
const t = copy.report;

const AUDIENCE_ICON: Record<ReportAudience, IconName> = { dietitian: 'nutrition', doctor: 'medkit', trainer: 'barbell', me: 'person' };

function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/health');
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** One part as a chip: its icon, its name and what it has. Tap to put it in or take it out. */
function PartChip({ part, on, line, empty, onToggle }: { part: ReportPart; on: boolean; line: string; empty: boolean; onToggle: () => void }) {
  const name = t.parts[part];
  return (
    <Pressable
      testID={`report-part-${part}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={on ? t.partOn(name) : t.partOff(name)}
      accessibilityHint={line}
      onPress={onToggle}
      style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : on ? opacity.full : opacity.muted * 1.4 }]}
    >
      <View style={[styles.chipIcon, { backgroundColor: on ? PART_TONE[part] : color.surfaceRaised }]}>
        <Icon name={PART_ICON[part]} tint={on ? color.printPaper : color.textMuted} small />
      </View>
      <View style={styles.flex}>
        <AppText variant="small" weight="extrabold" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" tone={empty ? 'muted' : on ? 'accent' : 'muted'} numberOfLines={1} testID={`report-part-${part}-line`}>
          {line}
        </AppText>
      </View>
      <Icon name={on ? 'checkmark-circle' : 'add-circle-outline'} tint={on ? color.accent : color.textMuted} small />
    </Pressable>
  );
}

/** The next four weeks as day chips, and "Not set" to clear it. */
function VisitPicker({ today, visit, onPick }: { today: LocalDate; visit: LocalDate | null; onPick: (day: LocalDate | null) => void }) {
  const days = Array.from({ length: VISIT_DAYS_AHEAD }, (_, i) => addDays(today, i));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.visitRow} testID="report-visit-days">
      <Pressable
        testID="report-visit-none"
        accessibilityRole="radio"
        accessibilityState={{ selected: visit === null }}
        accessibilityLabel={t.visitClear}
        onPress={() => onPick(null)}
        style={({ pressed }) => [styles.visitDay, visit === null ? styles.visitOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <Icon name="close" tint={visit === null ? color.onPrimary : color.textMuted} small />
        <AppText variant="caption" weight="bold" tone={visit === null ? 'onPrimary' : 'muted'}>
          {t.visitNone}
        </AppText>
      </Pressable>
      {days.map((day) => {
        const on = day === visit;
        const [, m, d] = day.split('-').map(Number);
        return (
          <Pressable
            key={day}
            testID={`report-visit-${day}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.visitDayLabel(longDay(day))}
            onPress={() => onPick(day)}
            style={({ pressed }) => [styles.visitDay, on ? styles.visitOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
          >
            <AppText variant="caption" weight="bold" tone={on ? 'onPrimary' : 'muted'}>
              {t.weekdaysShort[isoWeekday(day) - 1]}
            </AppText>
            <AppText variant="bodyLarge" weight="extrabold" tone={on ? 'onPrimary' : 'default'}>
              {String(d)}
            </AppText>
            <AppText variant="caption" tone={on ? 'onPrimary' : 'muted'}>
              {copy.months[m - 1]}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type Phase = { kind: 'idle' } | { kind: 'printing' } | { kind: 'done'; uri: string | null; pages: number; first: boolean };

interface BodyProps {
  profile: Profile;
  prefs: ReportPrefs;
  report: CareReport;
  today: LocalDate;
  numbersOff: boolean;
  glp1On: boolean;
  hasFullness: boolean;
  audience: ReportAudience;
  range: ReportRange;
}

function ReportBody({ profile, prefs, report, today, numbersOff, glp1On, hasFullness, audience, range }: BodyProps) {
  const reduceMotion = useReduceMotion();
  const ctx = { numbersOff, glp1On, hasFullness };
  const [name, setName] = useState(prefs.name || (profile.displayName ?? ''));
  const [notes, setNotes] = useState(prefs.notes);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [message, setMessage] = useState<string | null>(null);
  const available = availableParts(ctx);
  const picked = prefs.parts ?? defaultParts(ctx);
  const parts = orderedParts(picked, audience, ctx);
  const shownParts = parts.filter((p) => partHasData(report, p));
  // Numbers off: the screen never shows grams or calories; they go only in the file.
  const tiles = glanceTiles(report, numbersOff ? parts.filter((p) => p !== 'grams' && p !== 'calories') : parts);
  // The mini chart: protein against its target, or meals a day with numbers off (or no grams in it).
  const gramsShown = parts.includes('grams') && !numbersOff;
  const barTop = gramsShown ? Math.max(report.protein.targetG, ...report.days.map((d) => d.proteinG), 1) : Math.max(4, ...report.days.map((d) => d.meals));
  const bars = report.days.map((d) => (d.meals === 0 ? null : (gramsShown ? d.proteinG : d.meals) / barTop));
  const forLine = name.trim() ? `${t.docFor[audience]} · ${name.trim()}` : t.docFor[audience];
  const rangeLine = t.docRange(shortDay(report.from), shortDay(report.to), report.dayCount);
  const visit = prefs.visit !== null && prefs.visit >= today ? prefs.visit : null;
  const busy = phase.kind === 'printing';

  function choose(change: Partial<ReportPrefs>) {
    playHaptic('select');
    setPhase((p) => (p.kind === 'done' ? { kind: 'idle' } : p));
    void setReportPrefs(change);
  }

  function togglePart(part: ReportPart) {
    const next = picked.includes(part) ? picked.filter((p) => p !== part) : [...picked, part];
    playSound(picked.includes(part) ? 'open' : 'quest');
    choose({ parts: next });
  }

  function pickVisit(day: LocalDate | null) {
    choose({ visit: day });
    track('report_visit_set', day === null ? { cleared: true } : { days: daysBetween(today, day) });
    void resyncReminders();
  }

  async function make() {
    if (busy) return;
    setMessage(null);
    playHaptic('stepDone');
    playSound('open');
    setPhase({ kind: 'printing' });
    await setReportPrefs({ name: name.trim(), notes });
    const html = reportHtml({ report, parts: shownParts, audience, name: name.trim(), notes, madeOn: today, page: pageSize() });
    const printMs = reduceMotion ? 0 : duration.reportPrintStep * t.makingSteps.length;
    const [result] = await Promise.all([reportMaker.make(html, pageSize(), t.fileName(shortDay(today))), wait(printMs)]);
    if (!result.ok) {
      setPhase({ kind: 'idle' });
      setMessage(result.reason === 'update' ? t.needsUpdate : t.failed);
      return;
    }
    const first = prefs.made === 0;
    await setReportPrefs({ lastMadeAt: new Date().toISOString(), made: prefs.made + 1 });
    track('report_made', { days: range, for: audience, parts: shownParts.length, logged: report.loggedDays, pages: result.pages, numbersOff });
    playHaptic('milestone');
    playSound('badge');
    setPhase({ kind: 'done', uri: result.uri, pages: result.pages, first });
    // On the web the print window is already open; on a phone the share sheet comes up.
    if (reportMaker.kind === 'file' && result.uri) await share(result.uri);
  }

  async function share(uri: string) {
    const outcome = await reportMaker.share(uri, t.shareTitle);
    if (outcome === 'shared') track('report_shared', { for: audience });
    else setMessage(outcome === 'unavailable' ? t.shareUnavailable : t.failed);
  }

  async function print(uri: string) {
    playHaptic('select');
    if (await reportMaker.print(uri)) track('report_printed', { for: audience });
  }

  const questions = suggestedQuestions(audience, glp1On).filter((q) => !notes.includes(q));
  const remindersOff = !profile.reminderEnabled;

  return (
    <Screen
      glow="energy"
      footer={
        <View style={styles.footer}>
          <PrimaryButton
            testID="report-make"
            label={phase.kind === 'done' ? t.makeAgain : t.make}
            busy={busy}
            busyLabel={t.making}
            onPress={() => void make()}
            leading={<Icon name="document-text" tint={color.onPrimary} small />}
          />
          <TextLink testID="report-back" label={t.back} onPress={back} />
        </View>
      }
    >
      {phase.kind === 'done' && !reduceMotion ? <Confetti /> : null}
      <View style={styles.header}>
        <AppText variant="caption" weight="extrabold" tone="accent">
          {t.eyebrow.toUpperCase()}
        </AppText>
        <AppText variant="headline" weight="extrabold" accessibilityRole="header" testID="report-title">
          {t.title}
        </AppText>
        <AppText tone="muted">{t.intro}</AppText>
      </View>

      <ReportPaper
        tiles={tiles}
        forLine={forLine}
        rangeLine={rangeLine}
        bars={bars}
        barTone={gramsShown ? color.printProtein : color.printAccent}
        parts={shownParts}
        printing={busy}
        ready={phase.kind === 'done'}
      />

      {phase.kind === 'done' ? (
        <Card testID="report-done" accent={color.accent}>
          <View style={styles.doneTop}>
            <View style={styles.doneIcon}>
              <Icon name="checkmark-done" tint={color.onPrimary} />
            </View>
            <View style={styles.flex}>
              <AppText variant="bodyLarge" weight="extrabold" testID="report-done-title">
                {phase.first ? t.madeFirstTitle : t.madeTitle}
              </AppText>
              <AppText variant="small" tone="muted" testID="report-done-body">
                {reportMaker.kind === 'print' ? t.madeWeb : t.madeBody(report.dayCount, phase.pages)}
              </AppText>
            </View>
          </View>
          {phase.uri ? (
            <View style={styles.doneActions}>
              <SecondaryButton testID="report-share" label={t.share} onPress={() => void share(phase.uri as string)} leading={<Icon name="share-outline" tint={color.accent} small />} />
              <TextLink testID="report-print" label={t.print} onPress={() => void print(phase.uri as string)} />
            </View>
          ) : null}
        </Card>
      ) : null}

      {message ? (
        <AppText variant="small" weight="semibold" tone="gold" testID="report-message" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}

      {report.loggedDays === 0 ? (
        <AppText variant="small" tone="muted" testID="report-no-days">
          {t.noDays}
        </AppText>
      ) : report.loggedDays < REPORT_FEW_DAYS ? (
        <AppText variant="small" tone="muted" testID="report-few-days">
          {t.fewDays(report.loggedDays)}
        </AppText>
      ) : null}

      <Card testID="report-for">
        <AppText variant="bodyLarge" weight="extrabold">
          {t.forTitle}
        </AppText>
        <Segmented
          testID="report-audience"
          columns={2}
          options={REPORT_AUDIENCES.map((a) => ({ value: a, label: t.audiences[a], icon: AUDIENCE_ICON[a] }))}
          value={audience}
          onChange={(a) => choose({ audience: a })}
        />
        <AppText variant="bodyLarge" weight="extrabold">
          {t.rangeTitle}
        </AppText>
        <Segmented
          testID="report-range"
          options={REPORT_RANGES.map((r) => ({ value: String(r), label: t.ranges[r], icon: r === 14 ? 'calendar-outline' : 'calendar' }))}
          value={String(range)}
          onChange={(r) => choose({ range: Number(r) as ReportRange })}
        />
        <AppText variant="small" tone="muted" testID="report-range-note">
          {t.rangeNote(longDay(report.from), longDay(report.to))}
        </AppText>
      </Card>

      <Card testID="report-parts">
        <AppText variant="bodyLarge" weight="extrabold">
          {t.partsTitle}
        </AppText>
        <AppText variant="small" tone="muted">
          {t.partsHint}
        </AppText>
        <View style={styles.chips}>
          {available.map((part) => (
            <PartChip
              key={part}
              part={part}
              on={picked.includes(part)}
              line={partLine(report, part, numbersOff)}
              empty={!partHasData(report, part)}
              onToggle={() => togglePart(part)}
            />
          ))}
        </View>
        {numbersOff && picked.includes('grams') ? (
          <AppText variant="small" tone="gold" testID="report-grams-quiet">
            {t.gramsQuietNote}
          </AppText>
        ) : null}
        {available.includes('calories') && !picked.includes('calories') ? (
          <AppText variant="small" tone="muted">
            {t.caloriesNote}
          </AppText>
        ) : null}
      </Card>

      <Card testID="report-notes">
        <AppText variant="bodyLarge" weight="extrabold">
          {t.nameTitle}
        </AppText>
        {/* In a View so the web draws it above the card's glow. */}
        <View>
          <TextInput
            testID="report-name"
            value={name}
            onChangeText={setName}
            onBlur={() => void setReportPrefs({ name: name.trim() })}
            placeholder={t.namePlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.gold}
            cursorColor={color.gold}
            maxLength={NAME_MAX_CHARS}
            autoCapitalize="words"
            returnKeyType="done"
            accessibilityLabel={t.nameTitle}
            style={styles.input}
          />
        </View>
        <AppText variant="bodyLarge" weight="extrabold">
          {t.notesTitle}
        </AppText>
        {/* In a View so the web draws it above the card's glow. */}
        <View>
          <TextInput
            testID="report-notes-input"
            value={notes}
            onChangeText={setNotes}
            onBlur={() => void setReportPrefs({ notes })}
            placeholder={t.notesPlaceholder}
            placeholderTextColor={color.textMuted}
            selectionColor={color.gold}
            cursorColor={color.gold}
            maxLength={NOTE_MAX_CHARS}
            multiline
            accessibilityLabel={t.notesTitle}
            style={[styles.input, styles.notes]}
          />
        </View>
        <AppText variant="caption" tone="muted" align="right" testID="report-notes-count">
          {t.notesCount(notes.length, NOTE_MAX_CHARS)}
        </AppText>
        <View style={styles.questions}>
          {questions.map((q, i) => (
            <Pressable
              key={q}
              testID={`report-question-${i}`}
              accessibilityRole="button"
              accessibilityLabel={t.notesAdd(q)}
              onPress={() => {
                playHaptic('select');
                const next = addQuestion(notes, q, NOTE_MAX_CHARS);
                setNotes(next);
                void setReportPrefs({ notes: next });
              }}
              style={({ pressed }) => [styles.question, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <Icon name="add" tint={color.accent} small />
              <AppText variant="small" weight="semibold" style={styles.flex}>
                {q}
              </AppText>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card testID="report-visit">
        <AppText variant="bodyLarge" weight="extrabold">
          {t.visitTitle}
        </AppText>
        <AppText variant="small" tone="muted">
          {t.visitBody}
        </AppText>
        <VisitPicker today={today} visit={visit} onPick={pickVisit} />
        {visit ? (
          <AppText variant="small" weight="semibold" tone={remindersOff ? 'muted' : 'accent'} testID="report-visit-line">
            {visit === today ? t.visitToday : remindersOff ? t.visitRemindersOff : t.visitSet(longDay(visit))}
          </AppText>
        ) : null}
      </Card>

      <View style={styles.privacy}>
        <Icon name="lock-closed" tint={color.textMuted} small />
        <AppText variant="small" tone="muted" style={styles.flex}>
          {t.privacy}
        </AppText>
      </View>
    </Screen>
  );
}

export function ReportScreen() {
  const profile = useProfile();
  const params = useLocalSearchParams<{ for?: string; from?: string }>();
  const data = useHomeData();
  const ops = useOutboxOps();
  const timeZone = useTimeZone();
  const nowMs = useNow(MINUTE_MS);
  const feel = useFeel();
  const checkins = useCheckins();
  const calm = useCalm();
  const glp1 = useGlp1();
  const prefs = useReportPrefs();
  const [from] = useState(() => (typeof params.from === 'string' ? params.from : 'health'));
  const [asked, setAsked] = useState(() => (isReportAudience(params.for) ? params.for : null));

  useEffect(() => {
    track('report_opened', { from });
  }, [from]);

  // Opened straight from a reminder or a link, before Home has loaded the food.
  useEffect(() => {
    if (homeDataStore.get().status === 'idle') void loadCachedHome().then(() => refreshHome());
  }, []);

  // Opened for someone (the GLP-1 page opens it for a doctor): that's who it's for from now on,
  // and once it's saved the picker is back in charge.
  useEffect(() => {
    if (asked && prefs.loaded) void setReportPrefs({ audience: asked }).then(() => setAsked(null));
  }, [asked, prefs.loaded]);

  if (!profile) return <Redirect href="/" />;

  const { merged, state } = homeNow(profile, data.server, ops, timeZone, nowMs);
  const today = toAppDay(nowMs, timeZone).date;
  const audience = asked ?? prefs.audience;
  const span = reportSpan(today, prefs.range);
  const proteinTargetG = state.targets.proteinG;
  const fiberTarget = fiberTargetG(state.targets.maintainCalories, profile.pregnantOrBreastfeeding);
  const meals = [...merged.meals.values()];
  const workouts = [...merged.workouts.values()];
  const days = feelDays({ meals, workouts, checkins, timeZone, from: span.from, to: span.to, proteinTargetG, fiberTargetG: fiberTarget });
  const report = buildCareReport({
    from: span.from,
    to: span.to,
    timeZone,
    meals,
    workouts,
    sleep: Object.values(checkins).map((c) => ({ date: c.date, hours: c.hours, quality: c.quality })),
    feel: feel.checks,
    fullness: calm.fullness,
    glp1: glp1.on ? { form: glp1.form, shotDay: glp1.shotDay, tummy: glp1.tummy } : null,
    patterns: feelPatterns(days, feel.checks),
    proteinTargetG,
    fiberTargetG: fiberTarget,
  });
  const hasFullness = calm.fullness.some((e) => e.date >= span.from && e.date <= span.to);

  if (!prefs.loaded) return <Screen glow="energy">{null}</Screen>;
  return (
    <ReportBody
      profile={profile}
      prefs={prefs}
      report={report}
      today={today}
      numbersOff={calm.numbersOff}
      glp1On={glp1.on}
      hasFullness={hasFullness}
      audience={audience}
      range={prefs.range}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  flex: { flex: 1 },
  footer: { gap: spacing.xs },
  chips: { gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  chipOn: { borderColor: color.accent, backgroundColor: color.surfaceRaised },
  chipIcon: { width: size.touchMin - spacing.sm, height: size.touchMin - spacing.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  input: {
    minHeight: size.touchMin,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.body,
    fontFamily: fontFamily.medium,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  notes: { minHeight: size.touchMin * 2.5, textAlignVertical: 'top' },
  questions: { gap: spacing.xs },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    borderStyle: 'dashed',
  },
  visitRow: { gap: spacing.xs, paddingVertical: spacing.xs },
  visitDay: {
    width: size.reportVisitDay,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  visitOn: { backgroundColor: color.accent, borderColor: color.accent },
  doneTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  doneIcon: { width: size.touchMin, height: size.touchMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent },
  doneActions: { gap: spacing.xs },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});

