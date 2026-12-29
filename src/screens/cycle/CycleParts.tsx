// Stage 47: pieces shared by cycle-aware mode's Home card and its screen: the
// "Period started today" button, the phase's focus chips, the line about the
// next period, and the symptom check with a food tip for each.

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { contentLanguage } from '@core/contentLanguage.ts';
import { type CycleNow, type CyclePhase, readyList, type Symptom, SYMPTOMS, type SymptomLog } from '@core/cycle.ts';
import { daysBetween } from '@core/days.ts';
import { MENOPAUSE_DAYS } from '@core/perimenopause.ts';
import type { RecipePrefs } from '@core/recipes.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { SecondaryButton, TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { PHASE_COLOR, PHASE_SOFT } from '@/components/PhaseRing.tsx';
import { copy } from '@/copy/en-US.ts';
import { addStart, checkSymptoms } from '@/cycle/cycle.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { ListChips } from '@/screens/feelGood/ListChips.tsx';
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.cycle;

/** Where the next period is: a period day, due now, or in about N days. */
export function nextLine(now: CycleNow): string {
  if (now.late || now.daysToNext <= 0) return t.due;
  if (now.phase === 'period') return t.periodDay(now.day);
  return t.nextIn(now.daysToNext);
}

/** "Period started today": white with a gold edge (Home keeps its one gold button). */
export function StartButton({ today, onSaved }: { today: LocalDate; onSaved?: () => void }) {
  return (
    <SecondaryButton
      testID="cycle-started"
      label={t.started}
      leading={<Icon name="water" tint={color.accent} small />}
      onPress={() => {
        playHaptic('milestone');
        playSound('quest');
        void addStart(today);
        onSaved?.();
      }}
    />
  );
}

/** Days since her last period, or null with no date to count from. */
export function daysSinceLast(starts: readonly LocalDate[], today: LocalDate): number | null {
  const last = starts.find((d) => d <= today);
  return last ? daysBetween(last, today) : null;
}

/** In perimenopause a long wait is expected: it's counted, and never asked about like a date that's missing. */
export function LongSince({ since }: { since: number }) {
  return (
    <View style={styles.since} testID="cycle-since">
      <AppText variant="bodyLarge" weight="semibold">
        {copy.perimenopause.periodSince(since)}
      </AppText>
      <AppText variant="small" tone="secondary">
        {since >= MENOPAUSE_DAYS ? copy.perimenopause.periodYear : copy.perimenopause.periodChanging}
      </AppText>
    </View>
  );
}

/** Bleeding after a year without a period: always one for a doctor. */
export function BledLine() {
  return (
    <View style={styles.tip} testID="cycle-bled">
      <Icon name="medkit-outline" tint={color.accent} small />
      <AppText variant="small" weight="semibold" style={styles.flex}>
        {copy.perimenopause.bledAfterYear}
      </AppText>
    </View>
  );
}

/** Each phase has a shape as well as a color, so they can be told apart either way. */
export const PHASE_ICON: Record<CyclePhase, IconName> = { period: 'water', follicular: 'leaf', ovulation: 'sunny', luteal: 'moon' };

/** One way a body can feel, to tap on and off. */
export function SignChip({ label, on, onPress, testID, one = false }: { label: string; on: boolean; onPress: () => void; testID: string; /** Only one of them can be on. */ one?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={one ? 'radio' : 'checkbox'}
      accessibilityState={one ? { selected: on } : { checked: on }}
      aria-checked={on}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <AppText variant="small" weight="semibold">
        {label}
      </AppText>
    </Pressable>
  );
}

/** A few days before a likely period: iron foods, something nice and pads, a tap away from the shopping list. */
export function ReadyList({ now, prefs }: { now: CycleNow; prefs: RecipePrefs }) {
  const es = contentLanguage() === 'es';
  return (
    <View style={styles.check} testID="cycle-ready">
      <View>
        <AppText variant="small" weight="semibold">
          {t.readyTitle}
        </AppText>
        <AppText variant="small" tone="secondary">
          {t.readyLine}
        </AppText>
      </View>
      <ListChips testID="cycle-ready-add" names={readyList(prefs, now).map((item) => (es ? item.es : item.en))} />
    </View>
  );
}

/** What today's signs call for: said back in a line, with a tip for the first. */
export function SignsLine({ kinds }: { kinds: readonly Symptom[] }) {
  if (kinds.length === 0) return null;
  return (
    <View style={styles.check} testID="cycle-signs">
      <AppText variant="small" weight="semibold" testID="cycle-signs-today">
        {t.symptomsDone(kinds.map((k) => t.symptoms[k]).join(', '))}
      </AppText>
      <View style={styles.tip}>
        <Icon name="bulb" tint={color.gold} small />
        <AppText variant="small" style={styles.flex}>
          {t.tips[kinds[0]]}
        </AppText>
      </View>
    </View>
  );
}

export function FocusChips({ phase }: { phase: CyclePhase }) {
  return (
    <View style={styles.focus}>
      {t.focus[phase].map((word) => (
        <View key={word} style={[styles.focusChip, { backgroundColor: PHASE_SOFT[phase], borderColor: PHASE_COLOR[phase] }]}>
          <AppText variant="caption" weight="semibold">
            {word}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/**
 * How they feel today: "All good" or any of the signs, saved with each tap, with a
 * food tip. Compact (Home): once checked it folds to one line, and "Change" opens it again.
 * `bleeding`: a heavy flow is only asked about during a period. `lowDay`: the
 * daily check-in heard a low answer today, so nothing here says all is good.
 */
export function SymptomCheck({ today, log, compact, bleeding, lowDay = false }: { today: LocalDate; log: SymptomLog | null; compact: boolean; bleeding: boolean; lowDay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<Symptom | null>(null);
  const kinds = log?.kinds ?? [];
  const checked = log !== null;
  const good = checked && kinds.length === 0 && !lowDay;
  const tipKind = last && kinds.includes(last) ? last : (kinds[0] ?? null);

  function pick(kind: Symptom | 'good') {
    playHaptic('select');
    if (kind === 'good') {
      playSound('quest');
      setLast(null);
      void checkSymptoms(today, []);
      if (compact) setOpen(false);
      return;
    }
    const next = kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind];
    setLast(next.includes(kind) ? kind : null);
    void checkSymptoms(today, next);
  }

  const tip = checked ? (
    <FadeIn key={`${good}-${tipKind}`}>
      <View style={styles.tip} testID="cycle-tip">
        <Icon name={good ? 'happy' : 'bulb'} tint={good ? color.accent : color.gold} small />
        <AppText variant="small" weight="semibold" style={styles.flex}>
          {good ? t.goodTip : tipKind ? t.tips[tipKind] : t.savedTip}
        </AppText>
      </View>
    </FadeIn>
  ) : null;

  if (compact && checked && !open) {
    return (
      <View style={styles.check} testID="cycle-symptoms">
        <View style={styles.row}>
          <AppText variant="small" weight="semibold" style={styles.flex} testID="cycle-symptoms-done">
            {t.symptomsDone(good ? t.allGood : kinds.map((k) => t.symptoms[k]).join(', '))}
          </AppText>
          <TextLink inline testID="cycle-symptoms-change" label={t.change} onPress={() => setOpen(true)} />
        </View>
        {tip}
      </View>
    );
  }

  return (
    <View style={styles.check} testID="cycle-symptoms">
      {/* On the cycle page, the section above already asks it. */}
      {compact ? (
        <AppText variant="small" weight="semibold">
          {t.symptomsTitle}
        </AppText>
      ) : null}
      <View style={styles.chips}>
        <Pressable
          testID="cycle-symptom-good"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: good }}
          onPress={() => pick('good')}
          style={({ pressed }) => [styles.chip, good ? styles.chipGoodOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={good ? 'happy' : 'happy-outline'} tint={color.accent} small />
          <AppText variant="small" weight="semibold">
            {t.allGood}
          </AppText>
        </Pressable>
        {SYMPTOMS.filter((kind) => kind !== 'heavy' || bleeding || kinds.includes('heavy')).map((kind) => (
          <SignChip key={kind} testID={`cycle-symptom-${kind}`} label={t.symptoms[kind]} on={kinds.includes(kind)} onPress={() => pick(kind)} />
        ))}
      </View>
      {tip}
    </View>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  focus: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  focusChip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, borderWidth: size.borderWidth },
  check: { gap: spacing.sm },
  since: { gap: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    minHeight: size.glp1Chip,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: size.borderWidth,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  chipOn: { backgroundColor: color.chosen, borderColor: color.accent },
  chipGoodOn: { backgroundColor: color.chosen, borderColor: color.accent },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
}));
