// Stage 47: pieces shared by cycle-aware mode's Home card and its screen: the
// "Period started today" button, the phase's focus chips, the line about the
// next period, and the symptom check with a food tip for each.

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type CycleNow, type CyclePhase, type Symptom, SYMPTOMS, type SymptomLog } from '@core/cycle.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PHASE_COLOR, PHASE_SOFT } from '@/components/PhaseRing.tsx';
import { copy } from '@/copy/en-US.ts';
import { addStart, checkSymptoms } from '@/cycle/cycle.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { color, opacity, radius, size, spacing } from '@/theme/tokens.ts';

const t = copy.cycle;

/** Where the next period is: a period day, due now, or in about N days. */
export function nextLine(now: CycleNow): string {
  if (now.late || now.daysToNext <= 0) return t.due;
  if (now.phase === 'period') return t.periodDay(now.day);
  return t.nextIn(now.daysToNext);
}

/** The "Period started today" pill (not an amber button: Home keeps one of those). */
export function StartButton({ today, onSaved }: { today: LocalDate; onSaved?: () => void }) {
  return (
    <Pressable
      testID="cycle-started"
      accessibilityRole="button"
      onPress={() => {
        playHaptic('milestone');
        playSound('quest');
        void addStart(today);
        onSaved?.();
      }}
      style={({ pressed }) => [styles.start, { opacity: pressed ? opacity.pressed : opacity.full }]}
    >
      <Icon name="water" tint={color.onPrimary} small />
      <AppText variant="small" weight="semibold" tone="onPrimary">
        {t.started}
      </AppText>
    </Pressable>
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
 * How they feel today: "All good" or any of seven, saved with each tap, with a
 * food tip. Compact (Home): once checked it folds to one line, and "Change" opens it again.
 */
export function SymptomCheck({ today, log, compact }: { today: LocalDate; log: SymptomLog | null; compact: boolean }) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<Symptom | null>(null);
  const kinds = log?.kinds ?? [];
  const checked = log !== null;
  const good = checked && kinds.length === 0;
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
      <AppText variant="small" weight="semibold">
        {t.symptomsTitle}
      </AppText>
      <View style={styles.chips}>
        <Pressable
          testID="cycle-symptom-good"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: good }}
          onPress={() => pick('good')}
          style={({ pressed }) => [styles.chip, styles.chipGood, good ? styles.chipGoodOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
        >
          <Icon name={good ? 'happy' : 'happy-outline'} tint={good ? color.onPrimary : color.accent} small />
          <AppText variant="caption" weight="semibold" tone={good ? 'onPrimary' : 'default'}>
            {t.allGood}
          </AppText>
        </Pressable>
        {SYMPTOMS.map((kind) => {
          const on = kinds.includes(kind);
          return (
            <Pressable
              key={kind}
              testID={`cycle-symptom-${kind}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => pick(kind)}
              style={({ pressed }) => [styles.chip, on ? styles.chipOn : null, { opacity: pressed ? opacity.pressed : opacity.full }]}
            >
              <AppText variant="caption" weight="semibold" tone={on ? 'onPrimary' : 'default'}>
                {t.symptoms[kind]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {tip}
      {!compact && kinds.length > 0 ? (
        <AppText variant="small" tone="secondary" testID="cycle-care">
          {t.care}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: size.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: color.cyclePeriod,
  },
  focus: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  focusChip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, borderWidth: size.borderWidth },
  check: { gap: spacing.sm },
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
  chipOn: { backgroundColor: color.cyclePeriod, borderColor: color.cyclePeriod },
  chipGood: { borderColor: color.accent },
  chipGoodOn: { backgroundColor: color.chosen, borderColor: color.chosen },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: color.surfaceRaised },
});
