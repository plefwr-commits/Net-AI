// Stage 47 on Home: cycle-aware mode's card. A small phase ring with today's
// dot, the day and phase, when the next period is likely, what this phase is
// like with its two food focuses, and a "Period started today" button. In the
// last days before a likely period it turns into a get-ready list instead.
// With the daily check-in on, that asks how their body feels, and this card
// only says it back with a tip; with it off, the card asks for itself. Before
// there's a date, it asks for one. Tap the top to open the mode.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { type CycleNow, periodSoon } from '@core/cycle.ts';
import type { RecipePrefs } from '@core/recipes.ts';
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
import { sheet } from '@/theme/sheet.ts';
import { color, opacity, readable, spacing } from '@/theme/tokens.ts';

import { FocusChips, nextLine, ReadyList, SignsLine, StartButton, SymptomCheck } from './CycleParts.tsx';

const t = copy.cycle;

function open() {
  playHaptic('select');
  router.push('/cycle');
}

export function CycleCard({
  today,
  cycle,
  now,
  prefs,
  askedAbove,
}: {
  today: LocalDate;
  cycle: CycleData;
  now: CycleNow | null;
  prefs: RecipePrefs;
  /** The daily check-in is on, and asks how their body feels. */
  askedAbove: boolean;
}) {
  const [saved, setSaved] = useState(false);
  const log = cycle.symptoms.find((s) => s.date === today) ?? null;

  if (!now) {
    return (
      <Card testID="cycle-card">
        <View style={styles.top}>
          <Icon name="ellipse-outline" tint={color.accent} big />
          <View style={styles.flex}>
            <AppText variant="small" weight="semibold" tone="secondary">
              {t.title}
            </AppText>
            <AppText variant="bodyLarge" weight="semibold">
              {t.setUpTitle}
            </AppText>
          </View>
        </View>
        <AppText variant="small" tone="secondary">
          {t.setUpBody}
        </AppText>
        <StartButton today={today} onSaved={() => setSaved(true)} />
        <TextLink inline testID="cycle-pick-day" label={t.pickDay} onPress={open} />
      </Card>
    );
  }

  const startedToday = now.lastStart === today;
  const soon = periodSoon(now);
  return (
    <Card testID="cycle-card">
      <Pressable
        testID="cycle-open"
        accessibilityRole="button"
        accessibilityHint={t.open}
        onPress={open}
        style={({ pressed }) => [styles.top, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <PhaseRing spans={now.spans} length={now.length} day={now.day} phase={now.phase} testID="cycle-ring" accessibilityLabel={t.ringLabel(now.day, t.phaseWords[now.phase])}>
          <AppText variant="small" weight="semibold" testID="cycle-day">
            {t.dayLabel(now.day)}
          </AppText>
        </PhaseRing>
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {t.title}
          </AppText>
          <AppText variant="title" weight="bold" style={{ color: readable(PHASE_COLOR[now.phase]) }} testID="cycle-phase">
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
          <AppText weight="semibold" tone="protein" testID="cycle-saved">
            {t.startedSaved}
          </AppText>
        </FadeIn>
      ) : null}
      {/* The daily check-in says it with food in the days before, so it isn't said twice. */}
      {soon && askedAbove ? null : (
        <AppText variant="small" tone="secondary" testID="cycle-what">
          {t.phaseWhat[now.phase]}
        </AppText>
      )}
      {soon ? <ReadyList now={now} prefs={prefs} /> : <FocusChips phase={now.phase} />}
      {now.veryLate ? (
        <AppText variant="small" tone="secondary" testID="cycle-late">
          {t.late}
        </AppText>
      ) : null}
      {!startedToday && (now.phase !== 'period' || now.late) ? <StartButton today={today} onSaved={() => setSaved(true)} /> : null}
      {askedAbove ? <SignsLine kinds={log?.kinds ?? []} /> : <SymptomCheck today={today} log={log} compact bleeding={now.phase === 'period' && !now.late} />}
    </Card>
  );
}

const styles = sheet(() => ({
  flex: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
}));
