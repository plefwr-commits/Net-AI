// Sunday notes (Stage 39): the coach's notes on the week, as a card in the
// chat. A gold header with the week's dates, three tiles that pop in one after
// another (best day, MVP food, protein days), what worked, how this week's
// experiment went, and one thing to try with an "I'm in" that the coach keeps
// score on. Worked out from the logs each time it shows, so it's always true.
// Reduce Motion: everything appears at once, no confetti.

import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EXPERIMENT_TARGET, type ExperimentKey, type SundayNotes } from '@core/coachWeek.ts';
import { addDays, isoWeekday } from '@core/days.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { PrimaryButton } from '@/components/Buttons.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { PlateView } from '@/components/Material.tsx';
import type { CoachCard } from '@/coach/coachChat.ts';
import { copy } from '@/copy/en-US.ts';
import { color, duration, gradient, radius, size, spacing } from '@/theme/tokens.ts';

const m = copy.coachMemory;

export const EXPERIMENT_ICON: Record<ExperimentKey, IconName> = {
  steady: 'calendar',
  strong_start: 'sunny',
  front_load: 'time',
  protein_days: 'flag',
  train_refuel: 'barbell',
  chef_week: 'restaurant',
};

/** The number each experiment's "why" line is about. */
const WHY_COUNT: Record<ExperimentKey, (n: SundayNotes) => number> = {
  steady: (n) => n.loggedDays,
  strong_start: (n) => n.strongStarts,
  front_load: (n) => n.latePct ?? 0,
  protein_days: (n) => n.proteinDays,
  train_refuel: (n) => n.workoutDays,
  chef_week: (n) => n.cooks,
};

function dateParts(date: LocalDate): { month: string; day: number } {
  const [, mm, dd] = date.split('-').map(Number);
  return { month: copy.months[mm - 1], day: dd };
}

export function weekRange(from: LocalDate, to: LocalDate): string {
  const a = dateParts(from);
  const b = dateParts(to);
  return m.range(a.month, a.day, b.month, b.day);
}

/** How many days the notes cover. */
function daysIn(from: LocalDate, through: LocalDate): number {
  let n = 1;
  while (n < 7 && addDays(from, n) <= through) n++;
  return n;
}

function Tile({ icon, label, value, detail, index, testID, wide = false }: { icon: IconName; label: string; value: string; detail: string; index: number; testID: string; wide?: boolean }) {
  return (
    <FadeIn delayMs={index * duration.coachStagger} style={wide ? undefined : styles.tileWrap}>
      <View style={[styles.tile, wide && styles.tileWide]} testID={testID}>
        <View style={styles.row}>
          <Icon name={icon} tint={color.gold} small />
          <AppText variant="caption" weight="semibold" tone="secondary" numberOfLines={1}>
            {label}
          </AppText>
        </View>
        <AppText variant={wide ? 'bodyLarge' : 'body'} weight="semibold" numberOfLines={2}>
          {value}
        </AppText>
        {detail ? (
          <AppText variant="caption" weight="semibold" tone="gold" numberOfLines={1}>
            {detail}
          </AppText>
        ) : null}
      </View>
    </FadeIn>
  );
}

function Bar({ share }: { share: number }) {
  return (
    <View style={styles.track}>
      <LinearGradient colors={gradient.energy} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.bar, { width: `${Math.round(Math.min(Math.max(share, 0), 1) * 100)}%` }]} />
    </View>
  );
}

/** `canStart` is false on older notes in the chat, so the chat has one "I'm in" at most. */
export function NotesCard({
  card,
  notes,
  today,
  started,
  canStart,
  onStart,
}: {
  card: Extract<CoachCard, { kind: 'notes' }>;
  notes: SundayNotes;
  today: LocalDate;
  started: boolean;
  canStart: boolean;
  onStart: () => void;
}) {
  const [burst, setBurst] = useState(false);
  const of = daysIn(notes.weekStart, notes.through);
  const worked = [
    ...notes.wins.map((w) => ({ icon: 'restaurant' as IconName, text: m.workedWin(w.name, w.proteinG) })),
    ...(notes.strongStarts > 0 ? [{ icon: 'sunny' as IconName, text: m.workedStarts(notes.strongStarts) }] : []),
    ...(notes.loggedDays > 0 ? [{ icon: 'flame' as IconName, text: m.workedDays(notes.loggedDays) }] : []),
  ];
  const tried = notes.tried;
  const next = card.next;
  // Monday's and Tuesday's notes are about last week, and the thing to try starts this week.
  const thisWeek = card.frame.nextWeek <= today;
  return (
    <View style={styles.card} testID="coach-notes">
      <PlateView colors={gradient.protein} style={styles.head}>
        <View style={styles.headIcon}>
          <Icon name="newspaper" tint={color.onPrimary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="headline" weight="bold" tone="onPrimary" accessibilityRole="header">
            {notes.soFar ? m.soFarTitle : m.notesTitle}
          </AppText>
          <AppText variant="small" weight="semibold" tone="onPrimary" testID="notes-range">
            {weekRange(notes.weekStart, notes.through)}
          </AppText>
        </View>
      </PlateView>

      <View style={styles.tiles}>
        <Tile
          icon="calendar"
          label={m.bestDay}
          value={notes.best ? copy.weekdays[isoWeekday(notes.best.date) - 1] : m.notYet}
          detail={notes.best ? m.grams(notes.best.proteinG) : ''}
          index={0}
          testID="notes-best"
        />
        <Tile icon="barbell" label={m.proteinDays} value={m.proteinDaysValue(notes.proteinDays, of)} detail={notes.proteinG > 0 ? m.weekTotal(notes.proteinG) : ''} index={1} testID="notes-protein-days" />
      </View>
      <Tile wide icon="trophy" label={m.mvp} value={notes.mvp?.name ?? m.notYet} detail={notes.mvp ? m.mvpValue(notes.mvp.proteinG, notes.mvp.times) : ''} index={2} testID="notes-mvp" />

      <FadeIn delayMs={3 * duration.coachStagger} style={styles.section}>
        <AppText variant="caption" weight="semibold" tone="secondary">
          {m.worked}
        </AppText>
        {worked.length > 0 ? (
          worked.map((w) => (
            <View key={w.text} style={styles.row}>
              <Icon name={w.icon} tint={color.energy} small />
              <AppText variant="small" weight="semibold" style={styles.flex}>
                {w.text}
              </AppText>
            </View>
          ))
        ) : (
          <AppText variant="small" weight="semibold">
            {m.quiet}
          </AppText>
        )}
      </FadeIn>

      {tried ? (
        <FadeIn delayMs={4 * duration.coachStagger} style={styles.section}>
          <AppText variant="caption" weight="semibold" tone="secondary">
            {m.tried}
          </AppText>
          <View style={styles.row}>
            <Icon name={tried.hit ? 'trophy' : EXPERIMENT_ICON[tried.key]} tint={tried.hit ? color.gold : color.energy} small />
            <AppText variant="small" weight="semibold" style={styles.flex} testID="notes-tried">
              {tried.hit
                ? m.triedHit(m.experiments[tried.key].title)
                : notes.soFar
                  ? m.triedGoing(m.experiments[tried.key].title, tried.done, tried.target)
                  : m.triedPart(m.experiments[tried.key].title, tried.done, tried.target)}
            </AppText>
          </View>
          <Bar share={tried.done / tried.target} />
        </FadeIn>
      ) : null}

      {next ? (
        <FadeIn delayMs={5 * duration.coachStagger}>
          <LinearGradient colors={gradient.moveQuiz} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.try} testID="notes-try">
            <View style={styles.row}>
              <AppText variant="caption" weight="semibold" tone="onPrimary">
                {m.tryTitle}
              </AppText>
              <View style={styles.tag}>
                <AppText variant="caption" weight="semibold" tone="onPrimary">
                  {thisWeek ? m.tryThisWeek : m.tryNextWeek}
                </AppText>
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.headIcon}>
                <Icon name={EXPERIMENT_ICON[next]} tint={color.onPrimary} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyLarge" weight="semibold" tone="onPrimary" testID="notes-next">
                  {m.experiments[next].title}
                </AppText>
                <AppText variant="small" weight="semibold" tone="onPrimary">
                  {m.experiments[next].goal(EXPERIMENT_TARGET[next])}
                </AppText>
              </View>
            </View>
            <AppText variant="small" weight="semibold" tone="onPrimary">
              {`${m.experiments[next].why(WHY_COUNT[next](notes))} ${m.experiments[next].how}`}
            </AppText>
            {started ? (
              <View style={styles.inRow} testID="notes-started">
                <Icon name="checkmark-circle" tint={color.onPrimary} />
                <AppText weight="semibold" tone="onPrimary">
                  {m.started}
                </AppText>
              </View>
            ) : null}
            {burst ? <Confetti /> : null}
          </LinearGradient>
          {!started && canStart ? (
            <View style={styles.button}>
              <PrimaryButton
                label={m.start}
                onPress={() => {
                  setBurst(true);
                  onStart();
                }}
                testID="notes-start"
              />
            </View>
          ) : null}
        </FadeIn>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md, borderRadius: radius.lg, borderWidth: size.borderWidth, borderColor: color.gold, backgroundColor: color.surface, padding: spacing.md, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md },
  headIcon: {
    width: size.coachTileIcon,
    height: size.coachTileIcon,
    borderRadius: radius.pill,
    backgroundColor: color.onPrimarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tiles: { flexDirection: 'row', gap: spacing.xs },
  tileWrap: { flex: 1 },
  tileWide: { flex: 0 },
  tile: {
    flex: 1,
    minHeight: size.coachNotesTile,
    gap: spacing.xxs,
    borderRadius: radius.md,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
    padding: spacing.sm,
  },
  section: { gap: spacing.xs },
  track: { height: size.coachGauge, borderRadius: radius.pill, backgroundColor: color.ringTrack, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
  try: { gap: spacing.sm, borderRadius: radius.md, padding: spacing.md, overflow: 'hidden' },
  tag: { borderRadius: radius.pill, backgroundColor: color.onPrimarySoft, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  inRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  button: { marginTop: spacing.sm },
});
