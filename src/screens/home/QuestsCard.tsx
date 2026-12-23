// Today's quests on Home: three rows, each with a check that pops when it
// ticks off and a bar that fills as it gets closer. Finishing all three lifts
// the card and throws confetti (not with Reduce Motion).

import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { Quest, QuestKey } from '@core/quests.ts';

import { AppText } from '@/components/AppText.tsx';
import { Card } from '@/components/Card.tsx';
import { Confetti } from '@/components/Confetti.tsx';
import { Icon, type IconName } from '@/components/Icon.tsx';
import { copy, questProgress, questTitle } from '@/copy/en-US.ts';
import { useReduceMotion } from '@/hooks/useReduceMotion.ts';
import { colorMap } from '@/theme/perLook.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, duration, opacity, radius, size, spacing } from '@/theme/tokens.ts';

// Protein quests keep protein's amber; every other quest is the accent.
const KIND: Record<QuestKey, { icon: IconName; tint: string }> = colorMap(() => ({
  log_early: { icon: 'sunny-outline', tint: color.accent },
  two_meals: { icon: 'restaurant-outline', tint: color.accent },
  three_meals: { icon: 'restaurant-outline', tint: color.accent },
  protein_target: { icon: 'barbell-outline', tint: color.protein },
  protein_half_by_2: { icon: 'time-outline', tint: color.protein },
  protein_30_meal: { icon: 'flash-outline', tint: color.protein },
  swap: { icon: 'swap-horizontal-outline', tint: color.accent },
  workout: { icon: 'fitness-outline', tint: color.accent },
  idea: { icon: 'bulb-outline', tint: color.accent },
}));

function QuestRow({ quest, popped, numbersOff }: { quest: Quest; popped: boolean; numbersOff: boolean }) {
  const reduceMotion = useReduceMotion();
  const [pop] = useState(() => new Animated.Value(1));
  const [fill] = useState(() => new Animated.Value(quest.progress));
  useEffect(() => {
    if (!popped || reduceMotion) return;
    pop.setValue(0.4);
    const bounce = Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true });
    bounce.start();
    return () => bounce.stop();
  }, [popped, reduceMotion, pop]);
  useEffect(() => {
    if (reduceMotion) {
      fill.setValue(quest.progress);
      return;
    }
    const grow = Animated.timing(fill, { toValue: quest.progress, duration: duration.ringSweep, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    grow.start();
    return () => grow.stop();
  }, [quest.progress, reduceMotion, fill]);

  const kind = KIND[quest.key];
  const title = questTitle(quest, numbersOff);
  const progress = questProgress(quest, numbersOff);
  const width = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.row} accessible accessibilityLabel={copy.quests.row(title, quest.done)} testID={`quest-${quest.key}`}>
      <Animated.View
        style={[
          styles.check,
          { backgroundColor: quest.done ? kind.tint : color.surfaceRaised, transform: [{ scale: pop }] },
        ]}
      >
        <Icon name={quest.done ? 'checkmark' : kind.icon} tint={quest.done ? color.onPrimary : color.textSecondary} small />
      </Animated.View>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText variant="small" weight="semibold" style={[styles.flex, quest.done ? styles.doneText : null]}>
            {title}
          </AppText>
          {progress ? (
            <AppText variant="caption" weight="semibold" tone={quest.done ? 'accent' : 'muted'}>
              {progress}
            </AppText>
          ) : null}
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.bar, { width, backgroundColor: kind.tint }]} />
        </View>
      </View>
    </View>
  );
}

export function QuestsCard({ quests, numbersOff = false, poppedKey, celebrate }: { numbersOff?: boolean; quests: readonly Quest[]; poppedKey: QuestKey | null; celebrate: boolean }) {
  const reduceMotion = useReduceMotion();
  const doneCount = quests.filter((q) => q.done).length;
  const all = doneCount === quests.length && quests.length > 0;
  return (
    <Card style={styles.card} raised={all} testID="quests">
      <View style={styles.header}>
        <AppText weight="semibold" style={styles.flex}>
          {copy.quests.title}
        </AppText>
        <AppText variant="small" weight="semibold" tone={all ? 'accent' : 'secondary'} testID="quests-count">
          {copy.quests.count(doneCount, quests.length)}
        </AppText>
      </View>
      {quests.map((q) => (
        <QuestRow key={q.key} quest={q} popped={poppedKey === q.key} numbersOff={numbersOff} />
      ))}
      <AppText variant="caption" tone={all ? 'accent' : 'muted'} testID="quests-line">
        {all ? copy.quests.allDone : copy.quests.fresh}
      </AppText>
      {celebrate && !reduceMotion ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Confetti />
        </View>
      ) : null}
    </Card>
  );
}

const styles = sheet(() => ({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  check: { width: size.iconTile - spacing.sm, height: size.iconTile - spacing.sm, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  doneText: { opacity: opacity.muted },
  track: { height: size.pageDot / 2, borderRadius: radius.pill, backgroundColor: color.track, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
}));
