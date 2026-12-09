// Stage 45 on Home. The safety net's card (when most of the last few full
// days ran light): warm words, no numbers, a way to turn numbers off, a way to
// support, and "I'm okay". And with numbers off, the hunger and fullness card
// for the meal just eaten: two rows of five bubbles that save as they're tapped.

import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FULLNESS_MAX, type FullnessEntry } from '@core/fullness.ts';
import type { LocalDate } from '@core/types.ts';
import type { CareSignal } from '@core/underfueled.ts';

import { track } from '@/analytics/index.ts';
import { quietCare, rateMeal, setNumbersOff } from '@/calm/calm.ts';
import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ScaleBubble } from '@/components/ScaleBubble.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { color, duration, radius, size, spacing } from '@/theme/tokens.ts';

const LEVELS = Array.from({ length: FULLNESS_MAX }, (_, i) => i + 1);

export function CareCard({ care, today, numbersOff }: { care: CareSignal; today: LocalDate; numbersOff: boolean }) {
  const [okay, setOkay] = useState(false);
  useEffect(() => {
    track('care_shown', { days: care.days });
  }, [care.since, care.days]);
  // "I'm okay" thanks them first, then the card steps away for a week (or as
  // soon as they leave Home, if that comes first).
  const quieted = useRef(false);
  const quiet = useEffectEvent(() => {
    if (quieted.current) return;
    quieted.current = true;
    void quietCare(today);
  });
  useEffect(() => {
    if (!okay) return;
    const timer = setTimeout(quiet, duration.careThanksHold);
    return () => {
      clearTimeout(timer);
      quiet();
    };
  }, [okay]);
  const act = (action: 'numbers_off' | 'support' | 'okay', run: () => void) => () => {
    playHaptic('select');
    track('care_action', { action });
    run();
  };
  if (okay) {
    return (
      <FadeIn>
        <AppText weight="semibold" tone="accent" testID="care-okay-note">
          {copy.calm.careOkayNote}
        </AppText>
      </FadeIn>
    );
  }
  return (
    <Card testID="care-card" accent={color.feelMood}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="heart" tint={color.feelMood} />
        </View>
        <AppText variant="bodyLarge" weight="extrabold" style={styles.flex}>
          {copy.calm.careTitle}
        </AppText>
      </View>
      <AppText testID="care-body">{copy.calm.careBody(care.days)}</AppText>
      <AppText variant="small" tone="muted">
        {copy.calm.careQuiet}
      </AppText>
      <View style={styles.links}>
        {numbersOff ? null : <TextLink inline testID="care-numbers-off" label={copy.calm.careNumbersOff} onPress={act('numbers_off', () => void setNumbersOff(true, 'care'))} />}
        <TextLink inline testID="care-support" label={copy.calm.careSupport} onPress={act('support', () => router.push({ pathname: '/support', params: { from: 'care' } }))} />
        <TextLink
          inline
          tone="muted"
          testID="care-okay"
          label={copy.calm.careOkay}
          onPress={act('okay', () => setOkay(true))}
        />
      </View>
    </Card>
  );
}

export function FullnessCard({ meal, entry }: { meal: { id: string; name: string; date: LocalDate }; entry: FullnessEntry | null }) {
  const before = entry?.before ?? null;
  const after = entry?.after ?? null;
  const [justDone, setJustDone] = useState(false);

  function rate(which: 'before' | 'after', n: number) {
    playHaptic('select');
    void rateMeal(meal.id, meal.date, which, n);
    const other = which === 'before' ? after : before;
    if (other !== null) {
      playHaptic('milestone');
      playSound('quest');
      setJustDone(true);
    }
  }

  const row = (which: 'before' | 'after', picked: number | null) => {
    const side = which === 'before' ? copy.calm.before : copy.calm.after;
    const words = which === 'before' ? copy.calm.beforeLevels : copy.calm.afterLevels;
    const tint = which === 'before' ? color.feelEnergy : color.feelGut;
    const soft = which === 'before' ? color.feelEnergySoft : color.feelGutSoft;
    return (
      <View style={styles.row}>
        <View style={styles.rowLabel}>
          <AppText variant="small" weight="extrabold">
            {side}
          </AppText>
          <AppText variant="caption" weight="semibold" tone="muted" numberOfLines={1} testID={`fullness-${which}-word`}>
            {picked ? words[picked - 1] : ' '}
          </AppText>
        </View>
        <View style={styles.bubbles}>
          {LEVELS.map((n) => (
            <ScaleBubble
              key={n}
              testID={`fullness-${which}-${n}`}
              label={copy.calm.levelLabel(side, words[n - 1], n)}
              n={n}
              of={FULLNESS_MAX}
              picked={picked === n}
              tint={tint}
              soft={soft}
              onPress={() => rate(which, n)}
            />
          ))}
        </View>
      </View>
    );
  };

  return (
    <Card testID="fullness-card">
      <View style={styles.head}>
        <Icon name="restaurant" tint={color.feelGut} />
        <View style={styles.flex}>
          <AppText variant="caption" weight="extrabold" tone="muted">
            {copy.calm.fullnessTitle.toUpperCase()}
          </AppText>
          <AppText variant="bodyLarge" weight="extrabold" testID="fullness-ask" numberOfLines={2}>
            {copy.calm.fullnessAsk(meal.name)}
          </AppText>
        </View>
      </View>
      {row('before', before)}
      {row('after', after)}
      {before !== null && after !== null ? (
        justDone ? (
          <FadeIn>
            <AppText variant="small" weight="extrabold" tone="accent" testID="fullness-saved">
              {copy.calm.fullnessSaved}
            </AppText>
          </FadeIn>
        ) : (
          <AppText variant="small" weight="semibold" tone="accent" testID="fullness-saved">
            {copy.calm.fullnessSaved}
          </AppText>
        )
      ) : (
        <AppText variant="caption" tone="muted">
          {copy.calm.fullnessHint}
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  icon: { width: size.sourceDot, height: size.sourceDot, borderRadius: radius.md, backgroundColor: color.feelMoodSoft, alignItems: 'center', justifyContent: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { width: size.labTubeHeight, gap: spacing.xxs },
  bubbles: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
});
