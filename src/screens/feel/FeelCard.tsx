// Stage 44 on Home: the feel check. Three rows (energy, mood, tummy) of five
// bubbles; tapping all three saves it with a pop. Once checked, the card
// shows how this part of the day felt, the week's count and the lab's
// progress, with a way into the lab. With Reduce Motion on, nothing pops.

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { addDays } from '@core/days.ts';
import { FEEL_DIMS, FEEL_MAX, type FeelCheck, type FeelDim, type FeelSlot, type LabProgress } from '@core/feel.ts';
import type { LocalDate } from '@core/types.ts';

import { AppText } from '@/components/AppText.tsx';
import { TextLink } from '@/components/Buttons.tsx';
import { Card } from '@/components/Card.tsx';
import { FadeIn } from '@/components/FadeIn.tsx';
import { ScaleBubble } from '@/components/ScaleBubble.tsx';
import { Icon } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { feelSavedStore, saveFeelCheck } from '@/feel/feel.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { playSound } from '@/lib/sounds.ts';
import { useStore } from '@/state/store.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, radius, size, spacing } from '@/theme/tokens.ts';

export const FEEL_COLOR: Record<FeelDim, string> = colorMap(() => ({ energy: color.feelEnergy, mood: color.feelMood, gut: color.feelGut }));
export const FEEL_SOFT: Record<FeelDim, string> = colorMap(() => ({ energy: color.feelEnergySoft, mood: color.feelMoodSoft, gut: color.feelGutSoft }));

const LEVELS = Array.from({ length: FEEL_MAX }, (_, i) => i + 1);

/** Seven small dots: each lab day done, missed, today or still to come. */
export function LabDots({ lab }: { lab: LabProgress }) {
  return (
    <View style={styles.dots}>
      {lab.days.map((d) => (
        <View
          key={d.date}
          style={[styles.dot, d.did === true ? styles.dotDone : null, d.today ? styles.dotToday : null]}
        />
      ))}
    </View>
  );
}

/** The lab's own line: which day it is, or that its result is ready. */
export function LabLine({ lab, labName }: { lab: LabProgress; labName: string | null }) {
  return (
    <View style={styles.labRow} testID="feel-lab">
      <Icon name="flask" tint={color.feelMood} small />
      {lab.finished ? (
        <AppText variant="small" weight="semibold" tone="gold" testID="feel-result-ready">
          {copy.feel.resultReady}
        </AppText>
      ) : (
        <>
          <AppText variant="small" weight="semibold" testID="feel-lab-day" style={styles.flex} numberOfLines={1}>
            {`${copy.feel.labDay(lab.dayNumber, lab.days.length)}${labName ? `: ${labName}` : ''}`}
          </AppText>
          <LabDots lab={lab} />
        </>
      )}
    </View>
  );
}

export function FeelCard({
  today,
  slot,
  checks,
  lab,
  labName,
}: {
  today: LocalDate;
  slot: FeelSlot;
  checks: readonly FeelCheck[];
  lab: LabProgress | null;
  labName: string | null;
}) {
  const [picks, setPicks] = useState<Partial<Record<FeelDim, number>>>({});
  const [editing, setEditing] = useState(false);
  const done = checks.find((c) => c.date === today && c.slot === slot) ?? null;
  const slotWord = copy.feel.slotWords[slot];
  const weekChecks = checks.filter((c) => c.date > addDays(today, -7)).length;
  const ready = !!lab && lab.finished;
  const justSaved = useStore(feelSavedStore);
  const fresh = !!justSaved && justSaved.date === today && justSaved.slot === slot;

  function pick(dim: FeelDim, n: number) {
    playHaptic('select');
    const next = { ...picks, [dim]: n };
    setPicks(next);
    if (next.energy && next.mood && next.gut) {
      playHaptic('milestone');
      playSound('quest');
      void saveFeelCheck(today, slot, next.energy, next.mood, next.gut);
      setPicks({});
      setEditing(false);
    }
  }

  const labLine = lab ? <LabLine lab={lab} labName={labName} /> : null;

  if (done && !editing) {
    return (
      <Card testID="feel-card" raised={ready}>
        <View style={styles.head}>
          <Icon name="pulse" tint={color.feelEnergy} />
          <AppText variant="bodyLarge" weight="semibold" style={styles.flex} testID="feel-saved">
            {copy.feel.savedTitle(slotWord)}
          </AppText>
          <TextLink inline testID="feel-change" label={copy.feel.change} onPress={() => setEditing(true)} />
        </View>
        {fresh ? (
          <FadeIn>
            <AppText variant="small" weight="semibold" tone="accent" testID="feel-saved-note">
              {copy.feel.saved}
            </AppText>
          </FadeIn>
        ) : null}
        <View
          style={styles.chips}
          accessible
          accessibilityLabel={copy.feel.savedLine(
            copy.feel.levels.energy[done.energy - 1].toLowerCase(),
            copy.feel.levels.mood[done.mood - 1].toLowerCase(),
            copy.feel.levels.gut[done.gut - 1].toLowerCase(),
          )}
        >
          {FEEL_DIMS.map((dim) => (
            <View key={dim} style={[styles.chip, { borderColor: FEEL_COLOR[dim] }]} testID={`feel-chip-${dim}`}>
              <AppText variant="caption" weight="semibold" tone="secondary">
                {copy.feel.dims[dim]}
              </AppText>
              <AppText variant="caption" weight="semibold">
                {copy.feel.levels[dim][done[dim] - 1]}
              </AppText>
            </View>
          ))}
        </View>
        <AppText variant="small" tone="secondary" testID="feel-week-count">
          {copy.feel.checksWeek(weekChecks)}
        </AppText>
        {labLine}
        <TextLink inline testID="feel-open-lab" label={ready ? copy.feel.seeResult : copy.feel.openLab} onPress={() => router.push('/lab')} />
      </Card>
    );
  }

  return (
    <Card testID="feel-card" raised={ready}>
      <View style={styles.head}>
        <Icon name="pulse" tint={color.feelEnergy} />
        <View style={styles.flex}>
          <AppText variant="small" weight="semibold" tone="secondary">
            {copy.feel.cardTitle}
          </AppText>
          <AppText variant="bodyLarge" weight="semibold" testID="feel-ask">
            {copy.feel.ask(slotWord)}
          </AppText>
        </View>
      </View>
      {FEEL_DIMS.map((dim) => (
        <View key={dim} style={styles.row}>
          <View style={styles.rowLabel}>
            <AppText variant="small" weight="semibold">
              {copy.feel.dims[dim]}
            </AppText>
            <AppText variant="caption" weight="semibold" tone="secondary" testID={`feel-${dim}-word`} numberOfLines={1}>
              {picks[dim] ? copy.feel.levels[dim][picks[dim] - 1] : ' '}
            </AppText>
          </View>
          <View style={styles.bubbles}>
            {LEVELS.map((n) => (
              <ScaleBubble
                key={n}
                testID={`feel-${dim}-${n}`}
                label={copy.feel.bubbleLabel(copy.feel.dims[dim], copy.feel.levels[dim][n - 1], n)}
                n={n}
                of={FEEL_MAX}
                picked={picks[dim] === n}
                tint={FEEL_COLOR[dim]}
                soft={FEEL_SOFT[dim]}
                onPress={() => pick(dim, n)}
              />
            ))}
          </View>
        </View>
      ))}
      <AppText variant="caption" tone="secondary">
        {copy.feel.pickAll}
      </AppText>
      {labLine}
      <TextLink inline testID="feel-open-lab" label={ready ? copy.feel.seeResult : copy.feel.openLab} onPress={() => router.push('/lab')} />
    </Card>
  );
}

const styles = sheet(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: { width: size.labTubeHeight, gap: spacing.xxs },
  bubbles: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    borderWidth: size.borderWidth,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  labRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', gap: spacing.xxs },
  dot: {
    width: size.labBubbleDot,
    height: size.labBubbleDot,
    borderRadius: radius.pill,
    backgroundColor: color.labGlass,
    borderWidth: size.borderWidth,
    borderColor: color.labGlassEdge,
  },
  dotDone: { backgroundColor: color.feelGut, borderColor: color.feelGut },
  dotToday: { borderColor: color.feelMood },
}));
