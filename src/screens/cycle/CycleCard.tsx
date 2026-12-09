// Stage 47 on Home: cycle-aware mode's card. A small phase ring with today's
// dot, the day and phase, when the next period is likely, what this phase is
// like with its two food focuses, a "Period started today" button, and the
// symptom check with a tip. Before there's a date, it asks for one. Tap the top
// to open the mode.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CycleNow } from '@core/cycle.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { PHASE_COLOR, PhaseRing } from '@/components/PhaseRing.tsx';
import { copy } from '@/copy/en-US.ts';
import type { CycleData } from '@/cycle/cycle.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { color, opacity, spacing } from '@/theme/tokens.ts';

import { FocusChips, nextLine, StartButton, SymptomCheck } from './CycleParts.tsx';

const t = copy.cycle;

function open() {
  playHaptic('select');
  router.push('/cycle');
}

export function CycleCard({ today, cycle, now }: { today: LocalDate; cycle: CycleData; now: CycleNow | null }) {
  const [saved, setSaved] = useState(false);
  const log = cycle.symptoms.find((s) => s.date === today) ?? null;

  if (!now) {
    return (
      <Card testID="cycle-card" accent={color.cyclePeriod}>
        <View style={styles.top}>
          <Icon name="ellipse-outline" tint={color.cyclePeriod} big />
          <View style={styles.flex}>
            <AppText variant="caption" weight="extrabold" tone="muted">
              {t.title.toUpperCase()}
            </AppText>
            <AppText variant="bodyLarge" weight="extrabold">
              {t.setUpTitle}
            </AppText>
          </View>
        </View>
        <AppText variant="small" tone="muted">
          {t.setUpBody}
        </AppText>
        <StartButton today={today} onSaved={() => setSaved(true)} />
        <TextLink inline testID="cycle-pick-day" label={t.pickDay} onPress={open} />
      </Card>
    );
  }

  const startedToday = now.lastStart === today;
  return (
    <Card testID="cycle-card" accent={PHASE_COLOR[now.phase]}>
      <Pressable
        testID="cycle-open"
        accessibilityRole="button"
        accessibilityHint={t.open}
        onPress={open}
        style={({ pressed }) => [styles.top, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <PhaseRing spans={now.spans} length={now.length} day={now.day} phase={now.phase} testID="cycle-ring" accessibilityLabel={t.ringLabel(now.day, t.phaseWords[now.phase])}>
          <AppText variant="small" weight="extrabold" testID="cycle-day">
            {t.dayLabel(now.day)}
          </AppText>
        </PhaseRing>
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="muted">
            {t.title.toUpperCase()}
          </AppText>
          <AppText variant="title" weight="extrabold" style={{ color: PHASE_COLOR[now.phase] }} testID="cycle-phase">
            {t.phases[now.phase]}
          </AppText>
          <AppText variant="small" weight="semibold" testID="cycle-next">
            {nextLine(now)}
          </AppText>
        </View>
        <Icon name="chevron-forward" tint={color.textMuted} small />
      </Pressable>
      {saved && startedToday ? (
        <FadeIn>
          <AppText weight="extrabold" tone="protein" testID="cycle-saved">
            {t.startedSaved}
          </AppText>
        </FadeIn>
      ) : null}
      <AppText variant="small" tone="muted" testID="cycle-what">
        {t.phaseWhat[now.phase]}
      </AppText>
      <FocusChips phase={now.phase} />
      {now.veryLate ? (
        <AppText variant="small" tone="muted" testID="cycle-late">
          {t.late}
        </AppText>
      ) : null}
      {!startedToday && (now.phase !== 'period' || now.late) ? <StartButton today={today} onSaved={() => setSaved(true)} /> : null}
      <SymptomCheck today={today} log={log} compact />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
